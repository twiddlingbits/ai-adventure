import { type StepComparison, commitPlacements, planTransfers, depositObstacle, contentsCount, placementFor } from './transfers.ts';
import { pickupTriggersRule, resolveSteps, travelBlock } from './steps.ts';
import { bindSelf, stageRules, type AutoEffect } from '../format/steps.ts';
import { at, exits, place, room, routeOwner, surroundings } from './locations.ts';
import { adjusted, initial, declaration, propertyPath, matchesProperty, writes, type Value } from '../format/properties.ts';
import { playInteractions, type PlayInteraction } from '../format/containers.ts';
import {
  type ObjectMove,
  type WorldStepRule,
  alternatives,
  type RuleEffect,
  timingPhases,
  type TimingPhase,
  caught,
  readCondition,
  discoveryKey,
  interactionKey,
  interactionRef,
  validateAdventure,
  type Adventure,
  type AdventureObject,
  conditionList,
  type Conditions,
  type Condition,
  type Detail,
  type Blocker,
  isRemoteBlocker,
  type Interaction,
  type Warning,
  type Route,
} from '../format/adventure.ts';
import { type Advice, objectArguments, validateProposal } from '../gm/contract.ts';
import type { Action, Briefing, Discovery, NarrationInput, Proposal, Scene } from '../gm/contract.ts';
import { returnRoute } from './shortcuts.ts';
import { isParameterTest, parametersFor } from '../format/parameters.ts';
import { assignment, matchesInput, publicParameters, resolveInputs, type ActionInputs } from './inputs.ts';

type Position =
  { kind: 'initial' | 'held' | 'offstage' } | { kind: 'floor' | 'placed'; location: string } | { kind: 'inside'; container: string };

export interface GameState {
  location: string;
  random?: string;
  previousLocations?: Record<string, string>;
  positions: Record<string, Position>;
  properties: Record<string, Value>;
  usedSetInteractions?: string[];
  visits: Record<string, number>;
  paths?: Record<string, Record<string, 'seen' | 'traveled'>>;
  won: boolean;
  lost?: boolean;
  lossText?: string;
  quit?: boolean;
  quitText?: string;
  revealedObjectives?: string[];
  score?: number;
  encounter?: { stage: 'quiet' | 'listening' | 'alert'; from?: string; covered?: boolean };
  clues: string[];
  cues: string[];
  focus: string | null;
  pending: Action[];
  advice: Advice[];
  hintOffer?: string;
  attempts?: { id: string; count: number };
}

export interface Resolution {
  state: GameState;
  request: Proposal;
  interaction?: string;
  blocker?: 'input' | 'state';
  outcome: NarrationInput['outcome'];
  reason?: string;
  event?: { count: number; description?: string };
  observations: string[];
  discovery?: Discovery;
  literal?: string;
  guidance: string[];
  direct: boolean;
  reply: string;
  warnings?: string[];
  notices?: string[];
  interrupted?: boolean;
  tookStep?: boolean;
}

// A player can own facts and rules, never a physical object position.
function propertyOwners(a: Adventure) {
  return a.player ? [...a.objects, { ...a.player, id: 'player' }] : a.objects;
}

function worldOwners(a: Adventure) {
  return a.world ? [{ ...a.world, id: 'world' }] : [];
}

function allOwners(a: Adventure) {
  return [...worldOwners(a), ...propertyOwners(a), ...a.locations];
}

export function finished(s: GameState) {
  return s.won || !!s.lost || !!s.quit;
}

export function canQuit(a: Adventure) {
  return a.interactions.some(action => action.verb === 'quit' && !action.targetId);
}

// Publish the current title only. Higher ranks and their thresholds stay private.
export function scoreView(a: Adventure, s: GameState): Pick<Scene, 'score' | 'maxScore' | 'rank'> {
  if (s.score === undefined) return {};
  const score = s.score;
  if (!a.scoring) return { score };
  const source = declaration(a, a.scoring.property);
  const maxScore = typeof source === 'object' ? source.max : undefined;
  let rank: string | undefined;
  for (const entry of a.scoring.ranks ?? []) {
    if (entry.min > score) break;
    rank = entry.title;
  }
  return { score, ...(maxScore !== undefined && { maxScore }), ...(rank && { rank }) };
}

function checkEnding(a: Adventure, state: GameState, verb?: string, captured = false) {
  // Refresh the public total at every settled boundary, including setup and nonterminal steps.
  if (a.scoring) state.score = state.properties[a.scoring.property] as number;
  const ending = a.endings?.find(rule => {
    if (captured) return rule.after === caught;
    if (rule.after && rule.after !== verb) return false;
    return !rule.if || holds(a, state, rule.if);
  });
  if (ending?.outcome === 'lose') {
    state.lost = true;
    state.lossText = ending.text;
  } else if (ending?.outcome === 'quit') {
    state.quit = true;
    state.quitText = ending.text;
  } else if (ending) {
    state.won = true;
    if (ending.points !== undefined) state.score = ending.points;
  }
  return ending;
}

// Setup runs only start. A completed order settles end before preparing a new prompt.
export function prepareTurn(a: Adventure, before: GameState, completed = false) {
  if (finished(before)) return;
  let state = before;
  const observations: string[] = [];
  const guidance: string[] = [];
  const warnings: string[] = [];
  const boundaries: TimingPhase[] = completed ? ['onTurnEnd', 'onTurnStart'] : ['onTurnStart'];
  for (const phase of boundaries) {
    const previous = state;
    const next = { ...previous };
    const comparison = { ...previous };
    const events = runTiming(a, next, phase, comparison);
    if (completed && next.positions === previous.positions && next.properties === previous.properties && next.random === previous.random) continue;
    state = next;
    const reactions = reactToProperties(a, comparison, state);
    // Setup already displays the whole scene, including current gauges.
    observations.push(...events.text);
    if (completed) observations.push(...changedReadings(a, comparison, state));
    observations.push(...reactions.map(wording));
    for (const warning of reactions)
      if (typeof warning !== 'string' && warning.interrupt) warnings.push(warning.text);
    guidance.push(...events.guidance);
    const ending = checkEnding(a, state);
    if (ending) {
      state.pending = [];
      observations.push(ending.text);
    } else if (completed && canSee(a, state) !== canSee(a, previous)) observations.push(...project(a, state).observations);
    rememberObjectives(a, state);
    if (ending) break;
  }
  if (state !== before) return { state: rememberExits(a, state), observations, guidance, warnings };
}

export function initialState(a: Adventure, opening?: string[], seed = 0): GameState {
  const { usesRandom } = validateAdventure(a);
  if (!Number.isSafeInteger(seed) || seed < 0) throw new Error('Expected a nonnegative safe integer seed.');
  const state: GameState = {
    location: a.startingLocation,
    ...(usesRandom && { random: String(seed) }),
    visits: { [a.startingLocation]: 1 },
    positions: Object.fromEntries(a.objects.map((o) => [
      o.id,
      a.startingInventory?.includes(o.id) ? { kind: 'held' as const } :
      o.inside ? { kind: 'inside' as const, container: o.inside } :
        o.portable && !o.startingLocation ? { kind: 'offstage' as const } : { kind: 'initial' as const },
    ])),
    properties: Object.fromEntries(allOwners(a).flatMap((o) =>
      Object.entries(o.properties ?? {}).map(([key, value]) => [`${o.id}.${key}`, initial(value)] as const))),
    won: false,
    ...(a.encounter && { encounter: { stage: 'quiet' } }),
    clues: [],
    cues: [],
    focus: null,
    pending: [],
    advice: [],
  };
  const first = prepareTurn(a, state)!;
  opening?.push(...first.observations);
  return first.state;
}

export function objectLocation(a: Adventure, s: GameState, id: string) {
  const p = s.positions[id];
  switch (p.kind) {
    case 'initial': {
      const object = a.objects.find(o => o.id === id)!;
      return object.initiallyHidden ? undefined : object.startingLocation;
    }
    case 'placed':
    case 'floor':
      return p.location;
    case 'held':
      return s.location;
    case 'inside':
    case 'offstage':
      return undefined;
  }
}

// A fixture or untouched item belongs to its authored view. Loose items on
// a shared floor retain their placement even when seen from another position.
function present(a: Adventure, s: GameState, id: string) {
  const location = objectLocation(a, s, id);
  return !!location && (s.positions[id].kind === 'floor'
    ? room(a, s.location) === room(a, location)
    : at(a, s.location, location));
}

// Light follows its source. Its conditions never depend on visibility.
function illuminates(a: Adventure, s: GameState, o: AdventureObject) {
  return o.givesLightIf && present(a, s, o.id) &&
    holds(a, s, o.givesLightIf);
}

export function hasLight(a: Adventure, s: GameState): boolean {
  return !place(a, room(a, s.location)).dark || a.objects.some((o) => illuminates(a, s, o));
}

// Sight belongs to the observer. Nothing about night vision changes the room.
export function canSee(a: Adventure, s: GameState): boolean {
  const condition = a.player?.canSeeInDarkIf;
  return hasLight(a, s) || (!!condition && holds(a, s, condition));
}

function containerOf(a: Adventure, s: GameState, id: string) {
  const position = s.positions[id];
  if (position?.kind === 'inside')
    return a.objects.find((o) => o.id === position.container && o.container);
}

function canSeeContents(a: Adventure, s: GameState, container: AdventureObject) {
  return container.container !== undefined && container.container.access !== 'depositOnly' &&
    present(a, s, container.id) && canSee(a, s) &&
    (container.container.access === 'always' || container.container.reveal === 'always' ||
      s.properties[`${container.id}.open`] === true);
}

// A distant object can still cast light and be examined.
function withinReach(a: Adventure, s: GameState, id: string) {
  return present(a, s, id) && (place(a, s.location).parentObjects !== 'visibleOnly' ||
    objectLocation(a, s, id) === s.location);
}

function canReachContents(a: Adventure, s: GameState, container: AdventureObject) {
  const access = container.container && (container.container.access ?? 'open');
  return (access === 'always' || (access === 'open' && s.properties[`${container.id}.open`] === true)) &&
    withinReach(a, s, container.id) && canSee(a, s);
}

function reachable(a: Adventure, s: GameState, id: string) {
  const container = containerOf(a, s, id);
  if (container) return canReachContents(a, s, container);
  return (
    withinReach(a, s, id) &&
    (canSee(a, s) || s.positions[id].kind === 'held' || !!a.objects.find((o) => o.id === id)?.touch)
  );
}

function inScope(a: Adventure, s: GameState, action: Interaction) {
  return action.targetId === undefined || reachable(a, s, action.targetId);
}

function addressable(a: Adventure, s: GameState, id: string) {
  const container = containerOf(a, s, id);
  return container ? canSeeContents(a, s, container) : canSee(a, s) ? present(a, s, id) : reachable(a, s, id);
}

function hiddenContents(a: Adventure, s: GameState, id: string | undefined) {
  const container = id && containerOf(a, s, id);
  return !!container && !canSeeContents(a, s, container);
}

function usesHiddenContents(a: Adventure, s: GameState, action: Interaction) {
  const { targetId: target, effect } = action;
  if (hiddenContents(a, s, target)) return true;
  // A guarded withdrawal may name the compartment's hidden contents privately.
  if (movements(action).some(move => !move.objectId.startsWith('parameters.') &&
      !(typeof move.from === 'object' && 'inside' in move.from && move.from.inside === target &&
        a.objects.find(o => o.id === target)?.container?.access === 'depositOnly') &&
      !(move.from && 'system' in move.from && move.from.system === 'offstage') &&
      hiddenContents(a, s, move.objectId))) return true;
  return (action.effects ?? (effect ? [effect] : [])).some(change =>
    (change.type === 'increment' || change.type === 'decrement') && change.property.includes('.') &&
    hiddenContents(a, s, change.property.split('.')[0]));
}

function visibleContents(a: Adventure, s: GameState, container: AdventureObject) {
  if (!canSeeContents(a, s, container)) return;
  return a.objects.filter(({ id }) => {
    const position = s.positions[id];
    return position.kind === 'inside' && position.container === container.id;
  }).map(({ name }) => name);
}

function contentsDescription(container: AdventureObject, names: string[] | undefined) {
  if (!names) return;
  return names.length
    ? `Inside the ${container.name.toLowerCase()} — ${names.join(', ')}.`
    : `The ${container.name.toLowerCase()} is empty.`;
}

// Only displayed exits and passages actually traveled become player knowledge.
export function rememberExits(a: Adventure, state: GameState): GameState {
  if (!place(a, room(a, state.location)).dark || !canSee(a, state)) return state;
  const paths = { ...state.paths };
  for (const route of routes(a, state)) {
    const owner = routeOwner(a, state.location, route);
    if (!paths[owner]?.[route.id]) paths[owner] = { ...paths[owner], [route.id]: 'seen' };
  }
  return { ...state, paths };
}

function rememberTravel(a: Adventure, from: string, route: Route, state: GameState) {
  const paths = { ...state.paths };
  const owner = routeOwner(a, from, route);
  paths[owner] = { ...paths[owner], [route.id]: 'traveled' };
  const back = returnRoute(route, exits(a, route.to).filter(r => r.to === owner));
  if (back && (!back.visibleIf || holds(a, state, back.visibleIf))) {
    const reverse = routeOwner(a, route.to, back);
    paths[reverse] = { ...paths[reverse], [back.id]: 'traveled' };
  }
  return paths;
}

function knowledge(a: Adventure, s: GameState, route: Route) {
  return s.paths?.[routeOwner(a, s.location, route)]?.[route.id];
}

function routes(a: Adventure, s: GameState) {
  const visible = canSee(a, s);
  return exits(a, s.location).filter(
    r => (!r.visibleIf || holds(a, s, r.visibleIf)) && (visible || knowledge(a, s, r)),
  );
}

function firstBlocker<T extends Blocker>(a: Adventure, s: GameState, rules?: T[]) {
  return rules?.find((rule) => holds(a, s, rule.if));
}

function remoteRefusal(action: Interaction) {
  const first = action.blockers?.[0];
  return action.targetId && first && isRemoteBlocker(first, action.targetId) ? first.text : undefined;
}

function routeObstacle(a: Adventure, s: GameState, route: Route) {
  return firstBlocker(a, s, route.blockers)?.text ?? travelBlock(a, s, route.to);
}

function needsSight(a: Adventure, s: GameState, route: Route) {
  // A world with a movement hook supplies its own darkness policy.
  return !a.world?.onMoveAttempt && knowledge(a, s, route) !== 'traveled' &&
    (!canSee(a, s) || !canSee(a, { ...s, location: route.to }));
}

export function holds(a: Adventure, s: GameState, checks: Conditions) {
  return !!matches(a, s, checks);
}

// The state alone may satisfy an alternative. Count a wrong answer only
// when at least one required clause depended on the player's input.
function matches(a: Adventure, s: GameState, checks: Conditions, previous?: GameState, inputs?: ActionInputs) {
  let usedInput = false;
  for (const clause of conditionList(checks)) {
    const options = alternatives(clause);
    if (options.some(c => !isParameterTest(c) && holdsOne(a, s, c, previous))) continue;
    if (!inputs || !options.some(c => isParameterTest(c) && matchesInput(c, inputs))) return false;
    usedInput = true;
  }
  return usedInput ? 'input' : true;
}

function holdsOne(a: Adventure, s: GameState, c: Condition, previous?: GameState) {
  const test = readCondition(c);
  const { id, expected } = test;
  switch (test.kind) {
    case 'unmoved': return (s.positions[id].kind === 'initial') === expected;
    case 'at': return at(a, s.location, id) === expected;
    case 'property':
      if (id === 'player.carriedCount')
        return matchesProperty(a, id, Object.values(s.positions).filter(p => p.kind === 'held').length, expected);
      return matchesProperty(a, id, s.properties[id], expected, previous?.properties[id]);
    case 'inside': {
      const p = s.positions[test.item];
      return (p.kind === 'inside' && p.container === id) === expected;
    }
    case 'carrying': return (s.positions[id].kind === 'held') === expected;
    case 'offstage': return (s.positions[id].kind === 'offstage') === expected;
    case 'reachable': return reachable(a, s, id) === expected;
    case 'known': return s.clues.includes(id) === expected;
  }
}

function details(a: Adventure, s: GameState, entries: Detail[] = []) {
  return entries.filter((d) => !d.if || holds(a, s, d.if)).map((d) => d.text);
}

// Called only on a fresh state. Never append to a list held by an earlier save.
function rememberObjectives(a: Adventure, s: GameState) {
  for (const goal of a.objectives) {
    if (goal.optional && goal.revealIf && !s.revealedObjectives?.includes(goal.id) && holds(a, s, goal.revealIf))
      s.revealedObjectives = [...(s.revealedObjectives ?? []), goal.id];
  }
}

export function visibleGoals(a: Adventure, s: GameState) {
  return a.objectives.filter(goal => !goal.optional ||
    ((!goal.revealIf || s.revealedObjectives?.includes(goal.id)) &&
      (!goal.visibleIf || holds(a, s, goal.visibleIf))));
}

function objectives(a: Adventure, s: GameState) {
  const main = a.objectives.find(goal => goal.optional === undefined)!;
  const objective = s.won ? main.won ?? 'Adventure complete' : main.text;
  const optionalObjectives = visibleGoals(a, s).flatMap(goal => {
    if (!goal.optional) return [];
    return [{ text: goal.text, completed: holds(a, s, goal.completedIf) }];
  });
  return { objective, ...(optionalObjectives.length && { optionalObjectives }) };
}

function gauge(o: Pick<AdventureObject, 'id' | 'properties'>, s: GameState) {
  return Object.entries(o.properties ?? {}).flatMap(([key, declaration]) =>
    typeof declaration === 'object' && declaration.label
      ? [`${s.properties[o.id + '.' + key]}/${declaration.max} ${declaration.label}`] : [],
  ).join(', ');
}

// A threshold reported during an order may already be out of date at the end.
export function changedReadings(a: Adventure, before: GameState, after: GameState) {
  return [...worldOwners(a), ...propertyOwners(a), ...surroundings(a, after.location)].flatMap(owner => {
    const reading = gauge(owner, after);
    if (!reading || gauge(owner, before) === reading) return [];
    if (!('name' in owner)) return [reading + '.'];
    if ('routes' in owner) return canSee(a, after) ? [owner.name + ' · ' + reading + '.'] : [];
    return reachable(a, after, owner.id) ? ['The ' + owner.name.toLowerCase() + ' now reads ' + reading + '.'] : [];
  });
}

function status(a: Adventure, s: GameState, o: AdventureObject) {
  const detail = canSee(a, s) ? details(a, s, o.status)[0] : o.touch;
  const remaining = gauge(o, s);
  const container = containerOf(a, s, o.id);
  const barrier = container && canSeeContents(a, s, container) && !canReachContents(a, s, container);
  return remaining || barrier
    ? [detail, remaining && remaining + '.', barrier && 'Visible but out of reach.'].filter(Boolean).join(' ')
    : detail;
}

function activeTick(a: Adventure, state: GameState, owner: string, rule: NonNullable<AdventureObject['onTurnStepEnd']>[number]) {
  return (owner === 'player' || !!objectLocation(a, state, owner)) && (!rule.if || holds(a, state, rule.if));
}

// Queries only select a rule. Applying it can advance the random sequence.
function consequence(a: Adventure, state: GameState, effect: RuleEffect) {
  const key = effect.property;
  const current = state.properties[key];
  const next = effect.type === 'set' ? assignment(state, effect) :
    adjusted(declaration(a, key), current as number, effect)!;
  return current === next ? undefined : { properties: { ...state.properties, [key]: next } };
}

function enter(a: Adventure, before: GameState, state: GameState) {
  const notices: Warning[] = [];
  for (const location of surroundings(a, state.location)) {
    if (at(a, before.location, location.id)) continue;
    const rule = location.onEnter?.find(rule => !rule.if || holds(a, state, rule.if));
    if (!rule) continue;
    const changes = consequence(a, state, rule.effect);
    if (changes) {
      state.properties = changes.properties;
      notices.push({ text: rule.text, interrupt: rule.interrupt });
    }
  }
  return notices;
}

function travel(s: GameState, to: string) {
  return { location: to, visits: { ...s.visits, [to]: (s.visits[to] ?? 0) + 1 }, focus: null };
}

function locationRule(a: Adventure, state: GameState, location: Adventure['locations'][number], phase: TimingPhase) {
  return location[phase]?.find(rule =>
    (rule.effect.type !== 'movePlayer' || location.id === state.location) && (!rule.if || holds(a, state, rule.if)));
}

function autoEffects(rule: { effect?: AutoEffect | { type: 'movePlayer' }; effects?: AutoEffect[] }): AutoEffect[] {
  return rule.effects ?? (rule.effect && rule.effect.type !== 'movePlayer' ? [rule.effect] : []);
}

// Positions are planned before rolling. Only accepted groups may draw.
export function assignEffect(a: Adventure, state: GameState, writes: GameState['properties'], owner: string, effect: RuleEffect) {
  const key = propertyPath(owner, effect.property);
  const current = state.properties[key];
  const next = effect.type === 'set' ? assignment(state, effect) :
    adjusted(declaration(a, key), current as number, effect)!;
  if (next === current) return false;
  writes[key] = next;
  return true;
}

function assignGroup(a: Adventure, state: GameState, writes: GameState['properties'], owner: string, effects: AutoEffect[]) {
  let changed = false;
  for (const effect of effects) {
    if ('property' in effect && assignEffect(a, state, writes, owner, effect)) changed = true;
  }
  return changed;
}

// All guards see the same snapshot. Each phase commits its writes together.
function runTiming(a: Adventure, state: GameState, phase: TimingPhase, comparison: StepComparison, traveling = false) {
  const writes: GameState['properties'] = {};
  const text: string[] = [];
  const guidance: string[] = [];
  let warningStart: number | undefined;
  let interrupt = false;
  let destination: string | undefined;
  let selectedMove = false;
  function apply(location: Adventure['locations'][number] | undefined, rule: WorldStepRule, effects: AutoEffect[], moved = false) {
    const effect = rule.effect;
    if (effect?.type === 'movePlayer') {
      if (selectedMove || effect.to === state.location) return;
      // Select once. Losing to requested travel doesn't offer the next automatic move.
      selectedMove = true;
      if (traveling && !effect.overrideRequestedMove) return;
      destination = effect.to;
    } else if (!assignGroup(a, state, writes, location?.id ?? 'world', effects) && !moved) return;
    if (location && !at(a, state.location, location.id)) return;
    if (rule.text) text.push(rule.text);
    if (rule.gmNarrationGuidance) guidance.push(rule.gmNarrationGuidance);
    if (rule.interrupt) {
      interrupt = true;
      if (effect?.type !== 'movePlayer') warningStart ??= text.length - 1;
    }
  }
  const world = (a.world?.[phase] ?? []).filter(rule => !rule.if || holds(a, state, rule.if));
  const groups = world.map(autoEffects);
  const { positions, selections } = planTransfers(a, state, groups, c => holds(a, state, c));
  for (const [i, rule] of world.entries()) {
    const moves = selections[i];
    if (moves) apply(undefined, rule, groups[i], !!moves.length);
  }
  for (const location of a.locations) {
    const rule = locationRule(a, state, location, phase);
    if (rule) apply(location, rule, autoEffects(rule));
  }
  for (const owner of propertyOwners(a)) {
    for (const tick of owner[phase] ?? []) {
      if (!activeTick(a, state, owner.id, tick)) continue;
      const key = propertyPath(owner.id, tick.effect.property);
      const value = state.properties[key] as number;
      const next = adjusted(owner.properties![tick.effect.property], value, tick.effect)!;
      if (value !== next) writes[key] = next;
    }
  }
  if (Object.keys(writes).length) state.properties = { ...state.properties, ...writes };
  if (positions) commitPlacements(a, state, positions, comparison);
  return { text, guidance, interrupt, warnings: warningStart === undefined ? [] : text.slice(warningStart), destination };
}

function reactToProperties(a: Adventure, before: GameState, state: GameState) {
  const warnings: Warning[] = [];
  const owners = allOwners(a);
  if (state.properties === before.properties) return warnings;
  // All observers see the post-arithmetic scene, even if a reaction puts
  // out the only light. Commit Boolean assignments once, without recursion.
  const changes: GameState['properties'] = {};
  for (const object of owners) {
    for (const rule of object.onPropertyChange ?? []) {
      if (!matches(a, state, rule.if, before)) continue;
      if (rule.text && ('routes' in object ? at(a, state.location, object.id) : !('name' in object) || reachable(a, state, object.id)))
        warnings.push({ text: rule.text, interrupt: rule.interrupt });
      if (rule.effect) changes[propertyPath(object.id, rule.effect.property)] = assignment(state, rule.effect);
    }
  }
  if (Object.keys(changes).length) state.properties = { ...state.properties, ...changes };
  return warnings;
}

function wording(warning: Warning) {
  return typeof warning === 'string' ? warning : warning.text;
}

function inDanger(a: Adventure, s: GameState) {
  return !!a.encounter && room(a, s.location) === objectLocation(a, s, a.encounter.objectId);
}

function noisy(a: Adventure, s: GameState) {
  return a.encounter && holds(a, s, a.encounter.noisy);
}

// Reading the current scene does not advance the encounter.
function signals(a: Adventure, s: GameState) {
  const e = a.encounter,
    active = s.encounter;
  if (!e || !active || !inDanger(a, s) || s.lost || s.quit) return [];
  const signal = active.covered ? e.wait : active.stage === 'alert' ? e.alert : e.arrival;
  return noisy(a, s) ? [signal, e.noise] : [signal];
}

function afterStep(a: Adventure, previous: GameState, s: GameState, step: boolean, success?: string) {
  const e = a.encounter,
    active = s.encounter;
  if (!e || !active || finished(s)) return [];
  if (!inDanger(a, s)) {
    if (active.stage !== 'quiet') s.encounter = { stage: 'quiet' };
    return [];
  }
  if (!inDanger(a, previous) || room(a, previous.location) !== room(a, s.location)) {
    s.encounter = { stage: 'listening', ...(success === 'move' && { from: room(a, previous.location) }) };
    return signals(a, s);
  }
  const coverSpent = step && active.covered && success !== 'wait';
  if (coverSpent) s.encounter = { ...active, covered: false };
  if (noisy(a, s) && !noisy(a, previous)) {
    s.encounter = { ...active, covered: false, stage: 'alert' };
    return signals(a, s);
  }
  if (coverSpent && active.stage === 'alert') return signals(a, s);
  return [];
}

export function scene(a: Adventure, s: GameState): Scene {
  return project(a, s).scene;
}

export function inventoryText(a: Adventure, state: GameState) {
  const inventory = scene(a, state).inventory;
  return inventory.length ? `You are carrying ${inventory.join(', ')}.` : 'You are carrying nothing.';
}

// Give the narrator separate observations, including faint clues. The player's
// plain-text scene and the fallback use the very same list in the same order.
function project(a: Adventure, s: GameState, includeSignals = true) {
  const layers = surroundings(a, s.location);
  const inventory: string[] = [];
  const starting = new Map<string, string>();
  const locationItems: string[] = [];
  const scenery: string[] = [];
  const visible = canSee(a, s);
  for (const o of a.objects) {
    const position = s.positions[o.id];
    if (position.kind === 'inside' || !addressable(a, s, o.id)) continue;
    if (position.kind === 'held') {
      const contents = visibleContents(a, s, o);
      const label = [
        details(a, s, o.inventoryDescription)[0], gauge(o, s),
        contents?.length && 'contains ' + contents.join(', '),
      ].filter(Boolean).join(', ');
      const line = label ? `${o.name} (${label})` : o.name;
      if (a.startingInventory?.includes(o.id)) starting.set(o.id, line);
      else inventory.push(line);
      continue;
    }
    // A drop belongs to its exact position, including when felt in darkness.
    const drop = position.kind === 'floor' ? place(a, position.location) : undefined;
    const placement = drop && (drop.parentLocation || drop.id !== s.location) ? drop.name : undefined;
    if (!visible) {
      if (o.touch) scenery.push(placement ? placement + ' · ' + o.name + '.'
        : drop ? 'You can feel the ' + o.name.toLowerCase() + ' at your feet.' : o.touch);
      continue;
    }
    const current = status(a, s, o);
    const description = o.descriptions?.find(line => !line.if || holds(a, s, line.if))?.text;
    if (placement) scenery.push(placement + ' · ' + (description ?? o.name + '.'));
    else if (description) scenery.push(description);
    else if (position.kind === 'floor') scenery.push(`You see the ${o.name.toLowerCase()} on the floor.`);
    else if (o.portable) scenery.push(`In sight · ${o.name}.`);
    if (current && (description || o.portable || o.container)) scenery.push(current);
    else if (current && gauge(o, s)) scenery.push(o.name + ' · ' + current);
    const names = visibleContents(a, s, o);
    // A fixture can remain a valid target after its visible description has gone.
    // Never turn that private target list, or a touch clue in the dark, into a hint.
    if (!o.descriptions?.length || description || o.portable || placement || names) {
      locationItems.push(names?.length ? `${o.name} (${names.join(', ')})` : o.name);
    }
    const contents = contentsDescription(o, names);
    if (contents) scenery.push(contents);
  }
  const afterWin = s.won && (layers[1]?.afterWin ?? layers[0].afterWin);
  const view = !visible ? scenery : afterWin ? [afterWin] : [
    ...layers.map(location => gauge(location, s)).filter(Boolean).map(reading => reading + '.'),
    ...layers.flatMap(location => details(a, s, location.details)),
    ...scenery,
    ...layers.map(location => location.exitDescription),
  ];
  const globalReading = a.world && gauge({ id: 'world', properties: a.world.properties }, s);
  const personal = a.player && [a.player.description, details(a, s, a.player.status)[0], gauge({ id: 'player', properties: a.player.properties }, s)];
  const observations = [
    ...(visible ? layers.map(location => location.description) : [layers[0].dark]),
    globalReading && globalReading + '.',
    ...(personal ?? []), ...view,
  ].filter((fact): fact is string => !!fact);
  const back = routes(a, s).find((route) => room(a, route.to) === s.encounter?.from);
  if (back) observations.push(`The way you came in · ${back.label}.`);
  if (includeSignals) observations.push(...signals(a, s).map(wording));
  const scene: Scene = {
    canSee: visible,
    location: layers.map(location => location.name).join(' · '),
    description: s.lossText ?? s.quitText ?? observations.join(' '),
    exits: s.lost || s.quit
      ? []
      : routes(a, s).map((route) =>
          visible && routeObstacle(a, s, route)
            ? route.label + ' (blocked)'
            : route === back
            ? route.label + ' · way back'
            : !visible && needsSight(a, s, route)
              ? route.label + ' (remembered)'
              : route.label,
        ),
    locationItems: s.lossText || s.quitText || afterWin ? [] : locationItems,
    inventory: a.startingInventory ? [...a.startingInventory.flatMap(id => starting.get(id) ?? []), ...inventory] : inventory,
    ...(a.inventoryTakesStep && { inventoryTakesStep: true }),
    ...objectives(a, s),
    won: s.won,
    ...(s.lost && { lost: true }),
    ...(s.quit && { quit: true }),
    ...(!finished(s) && canQuit(a) && { canQuit: true }),
    ...scoreView(a, s),
  };
  return { scene, observations };
}

// Lift and transfer share all pickup checks. A direct transfer must never
// silently spend an extra turn or disturb an encounter.
function pickupObstacle(a: Adventure, s: GameState, object: AdventureObject) {
  const p = s.positions[object.id];
  if (!reachable(a, s, object.id)) {
    if (p.kind === 'inside') {
      const parent = containerOf(a, s, object.id);
      if (parent ? canSeeContents(a, s, parent) : reachable(a, s, p.container)) return 'That is out of reach.';
    }
    return 'You cannot reach that from here.';
  }
  const failed = firstBlocker(a, s, object.take?.blockers);
  if (failed) return failed.text;
  if (!object.portable) return `The ${object.name.toLowerCase()} stays where it is.`;
  if (p.kind === 'held') return `You already have the ${object.name.toLowerCase()}.`;
}

function needsSeparateTake(a: Adventure, s: GameState, item: string) {
  const take = a.objects.find(o => o.id === item)?.take;
  if (take?.into) return true;
  // A pickup moves the item to the player's position before step costs apply.
  const held: GameState = { ...s, positions: { ...s.positions, [item]: { kind: 'held' } } };
  return (
    inDanger(a, s) || pickupTriggersRule(a, held, item) || a.world?.onTurnStepEnd?.some(rule => !rule.if || holds(a, held, rule.if)) ||
    a.locations.some(l => locationRule(a, held, l, 'onTurnStepEnd')) ||
    !!firstBlocker(a, s, take?.blockers)?.effect ||
    propertyOwners(a).some(o => o.onTurnStepEnd?.some(rule => activeTick(a, held, o.id, rule)))
  );
}

type Refusal = { clarification: string; consequence?: never } | {
  reason: string;
  event?: string;
  consequence?: RuleEffect;
  blocker?: 'input' | 'state';
  overflow?: boolean;
};

// Availability and attempted actions use the same prerequisites, including after completion.
function blocked(a: Adventure, s: GameState, action: PlayInteraction, inputs?: ActionInputs | string, placement = planObjects(a, s, action, typeof inputs === 'object' ? inputs : undefined)): Refusal | undefined {
  if (s.won) return { reason: 'Your journey is complete.' };
  if (s.lost) return { reason: s.lossText! };
  if (s.quit) return { reason: s.quitText! };
  if (!inScope(a, s, action)) return { reason: remoteRefusal(action) ?? "You can't do that from here." };
  for (const rule of action.blockers ?? []) {
    const match = matches(a, s, rule.if, undefined, typeof inputs === 'object' ? inputs : undefined);
    if (match) {
      if ((rule.effect || rule.failureEvent) && typeof inputs === 'string') return { clarification: inputs };
      return { reason: rule.text, event: rule.failureEvent, blocker: match === 'input' ? 'input' : 'state', consequence: rule.effect };
    }
    if (typeof inputs === 'string' && conditionList(rule.if).some(c => alternatives(c).some(isParameterTest)))
      return { clarification: inputs };
  }
  if (typeof inputs === 'string') return { clarification: inputs };
  const failed = prerequisites(a, s, action, placement, inputs);
  if (failed) return failed;
  const travel = (action.effects ?? [action.effect]).find(change => change?.type === 'movePlayer');
  if (travel && travel.to !== s.location) {
    const block = travelBlock(a, s, travel.to);
    if (block) return { reason: block };
  }
}

function singleEffect(action: Interaction): Interaction['effect'] {
  return action.effect ?? (action.effects?.length === 1 ? action.effects[0] : undefined);
}

// A consequential refusal requires the same valid inputs and resources as success.
function prerequisites(a: Adventure, s: GameState, action: PlayInteraction, placement: Placement, inputs?: ActionInputs) {
  const count = inputs?.values.count;
  const effect = singleEffect(action);
  for (const change of action.effects ?? (effect ? [effect] : [])) {
    if (change.type !== 'increment' && change.type !== 'decrement') continue;
    const key = propertyPath(action.targetId, change.property);
    const current = s.properties[key] as number;
    const next = adjusted(declaration(a, key), current, change, typeof count === 'number' ? count : 1);
    if (next === undefined) return { overflow: true, reason: 'That many repetitions would exceed the limit.' };
    if (next === current) return { reason: 'That is already at its limit.' };
  }
  if (effect?.type === 'movePlayer' && s.location === effect.to)
    return { reason: 'You are already there.' };
  if (placement.reason) return { reason: placement.reason, blocker: placement.blocker, consequence: placement.consequence };
}

function movements(action: Interaction): ObjectMove[] {
  return (action.effects ?? [action.effect]).filter((c): c is ObjectMove => c?.type === 'moveObject');
}

type Placement = { positions?: GameState['positions']; reason?: string; blocker?: 'input'; consequence?: RuleEffect };

// Read every source from the original state. Only the finished arrangement
// needs to fit, so exchanging two objects never depends on declaration order.
function planObjects(a: Adventure, s: GameState, action: PlayInteraction, inputs?: ActionInputs): Placement {
  const moved = new Set<string>();
  const deposits = new Map<string, { capacity?: number; requireHeld?: boolean }>();
  const previewDelta = new Map<string, number>();
  let unboundPickups = 0;
  let positions: GameState['positions'] | undefined;
  const effect = singleEffect(action);
  for (const move of movements(action)) {
    const { to, objectId } = move;
    const from = move.from && 'system' in move.from ? move.from.system : move.from;
    const role = objectId.startsWith('parameters.') ? objectId.slice('parameters.'.length) : undefined;
    const id = role ? inputs?.values[role] : objectId;
    const box = 'inside' in to ? a.objects.find(o => o.id === to.inside) : undefined;
    if (box) {
      if (!reachable(a, s, box.id) || (box.container?.access !== 'depositOnly' && !canReachContents(a, s, box)))
        return { reason: 'You cannot reach inside from here.' };
      if (!deposits.has(box.id)) deposits.set(box.id, { capacity: box.container?.capacity });
    }
    if (typeof id !== 'string') {
      // Only a preview can lack these IDs. Count the declared places needed,
      // without guessing identities or publishing acceptance restrictions.
      if (from === 'reachable') unboundPickups++;
      if (box) previewDelta.set(box.id, (previewDelta.get(box.id) ?? 0) + 1);
      if (typeof from === 'object' && 'inside' in from)
        previewDelta.set(from.inside, (previewDelta.get(from.inside) ?? 0) - 1);
      if (!from || from === 'inventory') {
        const eligible = Object.keys(s.positions);
        if (!eligible.some(key => s.positions[key].kind === 'held')) return { reason: 'You have nothing suitable in hand.' };
      }
      continue;
    }
    if (moved.has(id)) return { reason: 'Choose different objects for those actions.' };
    moved.add(id);
    const object = a.objects.find(o => o.id === id)!;
    const pos = s.positions[id];
    if (!object.portable) {
      if (role || !('location' in to)) return { reason: 'That cannot be moved.' };
      if (objectLocation(a, s, id) === to.location) {
        if (effect) return { reason: 'It is already there.' };
        continue;
      }
      (positions ??= { ...s.positions })[id] = { kind: 'placed', location: to.location };
      continue;
    }
    if ((pos.kind === 'offstage') !== (from === 'offstage')) return { reason: 'That is unavailable.' };
    if (box && pos.kind === 'inside' && pos.container === box.id) return { reason: 'It is already inside.' };
    if (box) {
      const reason = depositObstacle(box, object);
      if (reason) return { reason };
      if (box.id === object.take?.into) {
        if (s.positions[box.id].kind !== 'held') return { reason: 'You need to be holding the container first.' };
        deposits.get(box.id)!.requireHeld = true;
      }
    }
    if (object.take?.into && 'system' in to && to.system === 'inventory')
      return { reason: 'That needs to stay in a container.' };
    // Only a generated put can treat visible contents of a held container
    // as the source of an otherwise inventory-only transfer.
    const source = (!from || from === 'inventory') && action.automaticPut &&
      pos.kind === 'inside' && s.positions[pos.container].kind === 'held'
      ? { inside: pos.container } : from;
    if (typeof source === 'object' && 'inside' in source) {
      const holder = a.objects.find(o => o.id === source.inside)!;
      const withdrawal = holder.container?.access === 'depositOnly' && holder.id === action.targetId && !role;
      if (!reachable(a, s, holder.id) || (!withdrawal && !canReachContents(a, s, holder)))
        return { reason: 'You cannot reach inside from here.' };
      if (pos.kind !== 'inside' || pos.container !== holder.id) return { reason: 'There is nothing to remove.' };
      const blocker = firstBlocker(a, s, object.take?.blockers);
      // Generated transfers physically handle the item, like a single take.
      if (blocker) return { reason: blocker.text, consequence: action.automaticPut ? blocker.effect : undefined };
    } else if (source === 'reachable' || typeof source === 'object') {
      if (typeof source === 'object' && (pos.kind === 'held' || objectLocation(a, s, id) !== source.location))
        return { reason: 'That is not there.' };
      if (pos.kind !== 'held') {
        if (!reachable(a, s, id)) return { reason: 'That is out of reach.' };
        if ((!('system' in to) || to.system !== 'inventory') && needsSeparateTake(a, s, id))
          return { reason: 'Pick it up separately first.' };
        const reason = pickupObstacle(a, s, object);
        if (reason) return { reason };
      }
    } else if (source !== 'offstage' && pos.kind !== 'held') {
      const visible = addressable(a, s, id);
      if (visible && object.take?.into && action.automaticPut) {
        if (pos.kind === 'inside' && pos.container === object.take.into) {
          const carrier = a.objects.find(o => o.id === pos.container)!;
          return { reason: `Pick up the ${carrier.name.toLowerCase()} first.` };
        }
        return { reason: 'Gather it in a suitable container first.' };
      }
      // A checked offer can fail possession after passing its item-specific
      // blockers. Count that like a rejected input, not a general obstacle.
      const checkedOffer = visible && role && action.blockers?.some(rule =>
        conditionList(rule.if).some(clause => alternatives(clause).some(test => Object.hasOwn(test, objectId))));
      return {
        reason: visible ? `You need the ${object.name.toLowerCase()} in hand.` : 'You need the item in hand.',
        blocker: checkedOffer ? 'input' : undefined,
      };
    }

    const next = placementFor(to, s.location);
    if ((next.kind === 'held' && pos.kind === 'held') ||
        (next.kind === 'floor' && pos.kind !== 'held' && objectLocation(a, s, id) === next.location)) {
      if (effect) return { reason: 'It is already there.' };
      continue;
    }
    (positions ??= { ...s.positions })[id] = next;
  }
  for (const [id, { capacity, requireHeld }] of deposits) {
    // An accessible box may itself leave play in this group. Reject the
    // deposit before rolling or discarding either item, regardless of order.
    const destination = (positions ?? s.positions)[id].kind;
    if (destination === 'offstage') return { reason: 'The container would no longer be available.' };
    if (requireHeld && destination !== 'held')
      return { reason: 'You need to keep holding the container.' };
    if (capacity === undefined) continue;
    const count = contentsCount(positions ?? s.positions, id);
    const overflow = count + (previewDelta.get(id) ?? 0) - capacity;
    if (overflow <= 0) continue;
    // Before the call, reachable inputs could free space in an open container.
    // At execution all inputs are bound, so every excess object is rejected.
    if (overflow > unboundPickups || !canReachContents(a, s, a.objects.find(o => o.id === id)!))
      return { reason: 'There is no more room inside.' };
    unboundPickups -= overflow;
  }
  return { positions };
}

export function discoveries(a: Adventure, s: GameState) {
  return s.clues.flatMap((key) => {
    const object = a.objects.find((o) => o.id === key);
    if (object) return object.discovery?.map((entry) => entry.text) ?? [];
    const effect = a.interactions.find((i) => discoveryKey(interactionRef(a, i)) === key)?.effect;
    if (effect?.type !== 'discover') return [];
    return [effect.text];
  });
}

// A public running total is safe only when this local action accounts for every unit.
function observedCount(a: Adventure, s: GameState, action: Interaction) {
  if (!action.targetId || action.effect?.type !== 'increment' || action.effect.amount !== undefined) return;
  const key = propertyPath(action.targetId, action.effect.property);
  const count = s.properties[key];
  if (typeof count !== 'number' || !count || count === Number.MAX_SAFE_INTEGER) return;
  if (!key.startsWith(action.targetId + '.') || initial(declaration(a, key)) !== 0) return;
  const writesCount = (rule: { effect?: RuleEffect }) => rule.effect?.property === key;
  if (a.locations.some(l => l.onEnter?.some(writesCount) || l.routes.some(r => r.blockers?.some(writesCount))) ||
      a.objects.some(o => o.take?.blockers?.some(writesCount) || o.drop?.blockers.some(writesCount)) ||
      a.interactions.some(other => (other !== action && writes(other, key)) || other.blockers?.some(writesCount)) ||
      a.world?.onStepResolved?.some(stage => stageRules(stage).some(rule =>
        (rule.effects ?? [rule.effect]).some(e => e && 'property' in e && (stage.forEach ?? [undefined]).some(id =>
          propertyPath('world', bindSelf(e.property, id)) === key)))) ||
      allOwners(a).some(owner => timingPhases.some(phase =>
        owner[phase]?.some(r => ('effects' in r && r.effects ? r.effects : [r.effect]).some(e =>
          e && 'property' in e && propertyPath(owner.id, e.property) === key))))) return;
  return count;
}

export function briefing(a: Adventure, s: GameState): Briefing {
  const objects = a.objects
    .filter((o) => addressable(a, s, o.id))
    .map((o) => {
      const position = s.positions[o.id];
      return {
        id: o.id,
        name: o.name,
        aliases: [...o.aliases],
        portable: !!o.portable,
        ...(!reachable(a, s, o.id) && { outOfReach: true as const }),
        ...(position.kind === 'held' && { held: true as const }),
        ...(position.kind === 'inside' && { inside: position.container }),
        status: status(a, s, o),
      };
    });
  const freeRefusals: Record<string, string> = {};
  const rules = playInteractions(a);
  const actions: Briefing['actions'] = rules
    .filter(action => (inScope(a, s, action) ||
      (remoteRefusal(action) && !rules.some(other => other !== action && other.verb === action.verb))) &&
      !usesHiddenContents(a, s, action))
    .map((action) => {
      const { verb, targetId, gmActionMeaning } = action;
      // Only the public verb vocabulary is needed to reject a remote attempt.
      const local = inScope(a, s, action);
      const running = local ? observedCount(a, s, action) : undefined;
      const refusal = remoteRefusal(action);
      const parameters = local ? publicParameters(action) : undefined;
      // A remote action cannot run its effect. Don't skip failure tracking,
      // close an outstanding question or dismiss a hint without a ruling.
      if (
        !local &&
        refusal &&
        !a.encounter && !a.world?.onStepResolved?.length && !allOwners(a).some(owner => timingPhases.some(phase => owner[phase])) &&
        !objects.some((o) => o.held) &&
        !s.attempts &&
        !s.hintOffer &&
        !s.pending.length &&
        !finished(s)
      )
        freeRefusals[verb] = refusal;
      return {
        verb,
        available: !blocked(a, s, action),
        ...(running !== undefined && { observedCount: running }),
        ...(local && movements(action).some(m => m.from && 'system' in m.from && m.from.system === 'reachable') &&
          objects.some(o => o.portable && !o.outOfReach && !needsSeparateTake(a, s, o.id)) &&
          { source: 'reachable' as const }),
        meaning: local ? gmActionMeaning : 'No target here.',
        ...(targetId === undefined ? { targetless: true as const } : { targetId: local ? targetId : undefined }),
        ...(parameters && { parameters }),
      };
    });
  return {
    premise: a.premise,
    ...(!canSee(a, s) && { dark: true }),
    voice: a.gmVoice,
    gameMasterName: a.gameMasterName,
    mode: a.mode,
    scene: scene(a, s),
    objects,
    actions,
    ...(Object.keys(freeRefusals).length && { freeRefusals }),
    visit: s.visits[s.location],
    routes: routes(a, s).map((route) => {
      const { id, label, aliases, to } = route;
      const blocked = canSee(a, s) && routeObstacle(a, s, route);
      return { id, label, aliases: [...aliases],
        ...(blocked && { blocked }),
        ...(room(a, to) === s.encounter?.from && { wayBack: true }),
      };
    }),
    focus: objects.some((o) => o.id === s.focus) ? s.focus : null,
    knownClues: discoveries(a, s),
    pending: s.pending.some(({ verb, target, parameters, destination }) => {
      const custom = playInteractions(a).find(i => i.verb === verb && (!target || i.targetId === target));
      return (verb !== 'move' && hiddenContents(a, s, target)) ||
        objectArguments(custom?.parameters, parameters).some(id => !addressable(a, s, id)) ||
        hiddenContents(a, s, destination) || (custom && usesHiddenContents(a, s, custom));
    }) ? [] : structuredClone(s.pending),
  };
}

export function narrationFacts(before: Briefing, after: Briefing): NarrationInput['facts'] {
  const changed: string[] = [],
    unchanged: string[] = [];
  for (const key of ['location', 'inventory', 'objective', 'won', 'quit', 'score', 'rank'] as const) {
    if (before.scene[key] === undefined && after.scene[key] === undefined) continue;
    const from = JSON.stringify(before.scene[key]),
      to = JSON.stringify(after.scene[key]);
    if (from === to) unchanged.push(`${key}: ${to}`);
    else changed.push(`${key}: ${from} → ${to}`);
  }
  if (JSON.stringify(before.scene.exits) !== JSON.stringify(after.scene.exits))
    changed.push(`exits: ${JSON.stringify(after.scene.exits)}`);
  return { changed, unchanged };
}

export function actionLabel(a: Adventure, s: GameState, action: Action, omitObjects = false): string {
  const rule = playInteractions(a).find(i => i.verb === action.verb && (!action.target || i.targetId === action.target));
  if (rule) {
    // Names come from public objects. Never turn a rule key into a sentence.
    const name = (id?: string) => a.objects.find(o => o.id === id && addressable(a, s, id))?.name;
    const roles = Object.keys(rule.parameters ?? {}).filter(key =>
      rule.parameters![key].type === 'object' && typeof action.parameters?.[key] === 'string');
    const refs = roles.map(key => {
      const label = name(action.parameters![key] as string);
      return label && roles.length > 1 ? key + ' ' + label : label;
    });
    const label = [name(action.target), ...(omitObjects ? [] : refs)].filter(Boolean).join(' · ');
    if (!label) return '';
    const values = Object.entries(action.parameters ?? {}).filter(([key]) => rule.parameters?.[key]?.type !== 'object')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => key + ' ' + (Array.isArray(value) ? value.join(', ') : String(value)));
    return values.length ? label + ' (' + values.join(', ') + ')' : label;
  }
  if (action.verb === 'move') return routes(a, s).find((r) => r.id === action.target)?.label ?? 'move';
  const target = a.objects.find((o) => o.id === action.target);
  return target ? `${action.verb} the ${target.name.toLowerCase()}` : action.verb;
}

// Match only a unique pending selection in the caller, never a new action.
export function matchesChoice(a: Adventure, s: GameState, option: Action, selection: string) {
  if (actionLabel(a, s, option).toLowerCase() === selection ||
      actionLabel(a, s, option, true).toLowerCase() === selection) return true;
  const rule = candidates(a, s, option)[0];
  const subjects = [...objectArguments(rule?.parameters, option.parameters), option.verb !== 'move' ? option.target : undefined];
  return a.objects.some((o) => subjects.includes(o.id) && addressable(a, s, o.id) &&
    [o.name, ...o.aliases].some((name) => name.toLowerCase() === selection));
}

export function compatibleTarget(a: Adventure, action: Action) {
  const rules = playInteractions(a).filter(i => i.verb === action.verb);
  return !action.target || !rules.length || rules.some(rule => rule.targetId === action.target);
}

// Blockers express what will happen, never which target the player meant.
function candidates(a: Adventure, state: GameState, request: Action) {
  const rules = playInteractions(a).filter(i => i.verb === request.verb);
  if (rules.length < 2) return rules.filter(i => !request.target || i.targetId === request.target);
  return rules.filter(i => (!request.target || i.targetId === request.target) &&
    inScope(a, state, i) && !usesHiddenContents(a, state, i));
}

export function resolve(
  a: Adventure,
  previous: GameState,
  proposal: Exclude<Proposal, { kind: 'hint' | 'score' }>,
  playerText = '',
): Resolution {
  const s: GameState = { ...previous, pending: [] };
  const location = a.locations.find((r) => r.id === s.location)!;
  const target =
    'target' in proposal && !(proposal.kind === 'action' && proposal.verb === 'move')
      ? a.objects.find((o) => o.id === proposal.target)
      : undefined;
  const nearby = target && reachable(a, s, target.id) ? target : undefined;
  const seen = target && addressable(a, s, target.id) ? target : undefined;
  const options = proposal.kind === 'action' ? candidates(a, s, proposal) : [];
  const action = options.length === 1 ? options[0] : undefined;
  // Hidden variants cannot widen the input range, even for an ambiguous request.
  if (options.length && proposal.kind === 'action' && !proposal.target) validateProposal(a, proposal, options);
  const ref = action && a.interactions.includes(action) ? interactionRef(a, action) : undefined;

  let inputs: ActionInputs | undefined;

  function answer(
    outcome: Resolution['outcome'],
    facts: string | string[] | ((after: GameState) => string[]),
    changes?: Partial<GameState>,
    extra: Pick<Resolution, 'event' | 'literal' | 'discovery' | 'reason'> & {
      warnings?: Warning[];
      direct?: boolean;
      fallback?: string;
      invalidInput?: boolean;
      consequence?: RuleEffect;
      captured?: boolean;
      route?: Route;
      destination?: string;
    } = {},
  ): Resolution {
    const comparison: StepComparison = { ...previous };
    const state = { ...s, ...changes, positions: s.positions };
    if (changes?.positions) commitPlacements(a, state, changes.positions, comparison);
    const { fallback, invalidInput, route, destination, captured, consequence: penalty, warnings: encounter = [], ...metadata } = extra;
    if (penalty) Object.assign(state, consequence(a, state, penalty));
    const warnings: string[] = [];
    // Keep later consequences after a mandatory warning in both the
    // fallback and the lines the harness delivers after narration.
    const notices: string[] = [];
    const ordered: string[] = [];
    function collect(entries: Warning[], defaultInterrupt: boolean) {
      for (const entry of entries) {
        const pause = typeof entry === 'string' ? defaultInterrupt : (entry.interrupt ?? defaultInterrupt);
        const text = wording(entry);
        ordered.push(text);
        if (!pause) notices.push(text);
        if (pause || warnings.length) warnings.push(text);
      }
    }
    const verb = proposal.kind === 'action' ? proposal.verb : undefined;
    const step = proposal.kind === 'action' && !invalidInput &&
      (outcome === 'succeeded' || outcome === 'observed' || outcome === 'blocked');
    const local = step ? runTiming(a, state, 'onTurnStepEnd', comparison, !!route || !!destination) : undefined;
    if (local) warnings.push(...local.warnings);
    const forced = local?.destination;
    const takenRoute = forced ? undefined : route;
    const to = forced ?? takenRoute?.to ?? destination;
    if (to) Object.assign(state, travel(state, to));
    if (takenRoute) state.paths = rememberTravel(a, previous.location, takenRoute, state);
    const arrived = previous.location !== state.location;
    if (arrived) collect(enter(a, previous, state), false);
    if (step) collect(resolveSteps(a, state, {
      verb: proposal.verb, result: outcome, traveled: !!takenRoute || arrived,
      targetId: seen?.id ?? (!target && action && inScope(a, previous, action) ? action.targetId : undefined),
    }, comparison), false);
    const reactions = reactToProperties(a, comparison, state);
    collect(reactions, false);
    collect(encounter, true);
    collect(afterStep(a, previous, state, step, outcome === 'succeeded' && !forced ? verb : undefined), true);
    const couldSee = canSee(a, previous);
    const visible = canSee(a, state);
    const examinedCopyGone = verb === 'examine' && target &&
      (comparison.removed?.has(target.id) || !addressable(a, state, target.id));
    const observations = typeof facts === 'function' ? facts(forced || examinedCopyGone ? previous : state) : typeof facts === 'string' ? [facts] : facts;
    // Select once for this action, after costs and before any ending is appended.
    if (outcome === 'succeeded' && action?.onSuccess) {
      const result = action.onSuccess;
      observations.push(typeof result === 'string' ? result : result.find(
        entry => !entry.if || matches(a, state, entry.if, comparison, inputs),
      )!.text);
    }
    if (penalty) observations.push(...changedReadings(a, comparison, state));
    const baseCount = observations.length;
    if (local) observations.push(...local.text);
    // A discovery is a completed interaction even though its ruling is observational.
    // A refusal can still spend fuel or change an encounter, but never completes the verb.
    const completed = outcome === 'succeeded' || (outcome === 'observed' && action?.effect?.type === 'discover');
    const ending = step ? checkEnding(a, state, completed ? ref : undefined, captured) : undefined;
    rememberObjectives(a, state);
    // Losing a light source and losing visibility are different events.
    const layers = surroundings(a, state.location);
    if (
      layers[0].dark &&
      hasLight(a, state) &&
      a.objects.some(
        (o) => illuminates(a, previous, o) && present(a, state, o.id) && !illuminates(a, state, o),
      )
    ) {
      const sources = a.objects.filter((o) => illuminates(a, state, o)).map((o) => o.name);
      collect([`Light still comes from the ${sources.join(' and the ').toLowerCase()}.`], false);
    }
    // Blocked movement can supply the same reason as an encounter notice.
    const information = notices.filter((notice) => !observations.includes(notice));
    const subject = action ? a.objects.find((o) => o.id === action.targetId) : seen;
    const traveled = !!takenRoute;
    if (!finished(state) && (traveled || (arrived && !(forced && local?.interrupt)) || (verb !== 'look' && couldSee !== visible))) {
      observations.push(...project(a, state, false).observations);
    } else if (
      subject?.container && outcome === 'succeeded' && previous.properties[`${subject.id}.open`] !== state.properties[`${subject.id}.open`]
    ) {
      const contents = contentsDescription(subject, visibleContents(a, state, subject));
      if (contents) observations.push(contents);
    }
    const relevant =
      subject && (!target || subject.id === target.id) && addressable(a, state, subject.id) && state.location === s.location;
    const guidance = !visible
      ? []
      : [...layers.map(location => location.gmNarrationGuidance), relevant && subject.gmNarrationGuidance,
          (relevant || !action?.targetId || (arrived && outcome === 'succeeded' && couldSee && nearby)) && action?.gmNarrationGuidance,
          ...(local?.guidance ?? []), takenRoute?.gmNarrationGuidance].filter(
          (note): note is string => Boolean(note),
        );
    const actionFacts = fallback ? [fallback] : observations.slice(0, baseCount);
    return {
      state,
      request: proposal,
      ...(action && { interaction: interactionKey(action) }),
      warnings,
      ...(information.length && { notices: information }),
      ...(step && { tookStep: true }),
      interrupted: !!local?.interrupt || warnings.length > 0 || (couldSee && !visible),
      outcome,
      observations: ending ? [...observations, ending.text] : observations,
      guidance,
      reason: outcome === 'blocked' ? observations[0] ?? ending?.text : undefined,
      direct: action?.effect?.type === 'increment' && action.effect.amount === undefined,
      ...metadata,
      reply: [
        ...(extra.event && extra.event.count > 1 ? [`Repetitions: ${extra.event.count}.`] : []),
        ...actionFacts,
        extra.discovery?.observation,
        extra.literal,
        ...observations.slice(baseCount),
        ...ordered.filter(text => !observations.includes(text) && !ending?.text.includes(text)),
        ending?.text,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // No observable event to describe. The outcome and scene still constrain the
  // narrator. Only offline play or a failed narration needs a default line.
  const noAction = (fallback: string) => answer('no_action', [], undefined, { fallback });

  function examine(object: AdventureObject) {
    if (!canSee(a, s)) return answer('observed', after => [status(a, after, object) ?? 'It is too dark to see any detail.']);
    const cue = object.cue && !s.cues.includes(object.id) && details(a, s, [object.cue])[0];
    const entries = object.discovery ?? [];
    const learned = entries.length > 0 && !s.clues.includes(object.id);
    const observation = entries.filter((entry) => !entry.verbatim).map((entry) => entry.text).join(' ');
    const observations = [object.examination];
    for (const layer of surroundings(a, s.location))
      observations.push(...details(a, s, layer.details?.filter(d => d.about === object.id)));
    if (cue) observations.push(cue);
    const contents = contentsDescription(object, visibleContents(a, s, object));
    if (contents) observations.push(contents);
    return answer(
      'observed',
      after => {
        const current = status(a, after, object);
        return current ? [...observations, current] : observations;
      },
      {
        focus: object.id,
        cues: cue ? [...s.cues, object.id] : s.cues,
        clues: learned ? [...s.clues, object.id] : s.clues,
      },
      {
        literal: entries.find((entry) => entry.verbatim)?.text,
        ...(observation && { discovery: { observation } }),
      },
    );
  }

  const transfer = (id: string, position: Position) => ({ ...s.positions, [id]: position });
  const retained = (reason: string, id: string) =>
    s.positions[id].kind === 'held'
      ? [reason, `You still have the ${a.objects.find((o) => o.id === id)!.name.toLowerCase()}.`]
      : [reason];

  if (s.won) return answer('blocked', 'Your journey is complete.');
  if (s.lost) return answer('blocked', s.lossText!);
  if (s.quit) return answer('blocked', s.quitText!);
  switch (proposal.kind) {
    case 'clarify': {
      const options = proposal.options;
      if (
        options.some((option) => {
          // An omitted or substituted target must not reveal a hidden interaction label.
          const local = candidates(a, s, option);
          if (!local.length && playInteractions(a).some(i => i.verb === option.verb)) return true;
          const custom = local[0];
          if (!compatibleTarget(a, option)) return true;
          if (custom && usesHiddenContents(a, s, custom)) return true;
          if (custom && !remoteRefusal(custom) && !inScope(a, s, custom)) return true;
          if (objectArguments(custom?.parameters, option.parameters).some(id => !reachable(a, s, id))) return true;
          if (
            option.destination &&
            !['here', 'unknown'].includes(option.destination) &&
            !reachable(a, s, option.destination)
          )
            return true;
          if (!option.target) return false;
          return option.verb === 'move'
            ? !routes(a, s).some((r) => r.id === option.target)
            : !addressable(a, s, option.target);
        })
      ) {
        return answer('blocked', 'You cannot see that from here.');
      }
      const concise = options.map(option => actionLabel(a, s, option, true));
      const sharedObjects = options.every(option => {
        const rule = playInteractions(a).find(i => i.verb === option.verb && i.targetId === option.target);
        const roles = Object.keys(rule?.parameters ?? {}).filter(k => rule!.parameters![k].type === 'object');
        return roles.every(key => options.every(other => other.parameters?.[key] === option.parameters?.[key]));
      });
      const labels = sharedObjects && new Set(concise).size === concise.length
        ? concise : options.map((option) => actionLabel(a, s, option));
      if (labels.some(label => !label) || new Set(labels.map(label => label.toLowerCase())).size !== labels.length)
        return answer('clarify', 'Which action do you want to try? Please describe just one.');
      return answer(
        'clarify',
        'Which would you like? ' +
          `${labels.map((label, i) => `${i + 1}. ${label}`).join(' · ')}`,
        { pending: structuredClone(options) },
      );
    }
    case 'cancel':
      return answer('cancelled', 'All right. What do you do?');
    case 'quote':
    case 'unsupported':
      return noAction(proposal.kind === 'quote' ? 'There is no reply.' : 'Nothing happens.');
    case 'question': {
      if (proposal.topic === 'location') {
        const here = location.parentLocation
          ? scene(a, s).location + '.'
          : "You're at the " + location.name.toLowerCase() + '.';
        return answer('observed', here, undefined, { direct: true });
      }
      if (target && !seen) return answer('blocked', 'You cannot see that from here.');
      // A read-only question must never grant a discovery, change focus or use a step.
      if (nearby && !canSee(a, s))
        return answer(
          'observed',
          proposal.topic === 'visibility'
            ? "It's too dark to see it."
            : (status(a, s, nearby) ?? "It's too dark to see any detail."),
        );
      const response = seen && status(a, s, seen);
      if (response) return answer('observed', response, undefined, { direct: true });
      if (proposal.topic === 'inspect') return answer('observed', project(a, s).observations);
      if (seen && proposal.topic === 'visibility')
        return answer('observed', `You can see the ${seen.name.toLowerCase()} here.`);
      return noAction('You can look around or examine something nearby.');
    }
  }
  // A scripted proposal can guess an ID the public action picker never offered.
  // Reject it before targeting a step rule or advancing a deadline.
  if (target && hiddenContents(a, s, target.id))
    return { ...answer('blocked', 'You cannot reach that from here.', undefined, { invalidInput: true }), state: previous };
  if (options.some(rule =>
      objectArguments(rule.parameters, proposal.parameters).some(id => !addressable(a, s, id))))
    return { ...answer('blocked', 'That is not available here.', undefined, { invalidInput: true }), state: previous };
  if (options.length > 1) {
    if (options.length > 3 || proposal.description || (proposal.parameters && !options.every(i =>
      Object.keys(proposal.parameters!).every(key => i.parameters?.[key]?.type === 'object'))))
      return answer('clarify', 'Which target do you mean?');
    return resolve(a, previous, {
      kind: 'clarify', options: options.map(i => ({ ...proposal, target: i.targetId })),
    }, playerText);
  }
  if (!action && playInteractions(a).some(i => i.verb === proposal.verb))
    return answer('blocked', 'That action is unavailable here.', undefined, { invalidInput: true });
  if (action && usesHiddenContents(a, s, action))
    return answer('blocked', 'You cannot do that from here.');
  if (action?.targetId && !proposal.target && reachable(a, s, action.targetId) &&
      (action.effects ?? [action.effect]).some(c => c?.type === 'moveObject' || c?.type === 'movePlayer'))
    return answer('clarify', 'Which target do you mean?');
  if (proposal.description && !proposal.target && action && !inScope(a, s, action)) {
    const refusal = remoteRefusal(action);
    if (refusal) return answer('blocked', refusal);
  }
  if (proposal.description && proposal.verb !== 'drop' && !(action && movements(action).length))
    return answer('blocked', [], undefined, {
      reason: 'Unsupported method',
      fallback: 'You cannot do that here.',
    });
  if (a.inventoryTakesStep && proposal.verb === 'inventory')
    return answer('observed', inventoryText(a, s), undefined, { direct: true });
  switch (proposal.verb) {
    case 'wait':
      if (s.encounter && inDanger(a, s)) {
        const e = a.encounter!;
        if (noisy(a, s)) return answer('succeeded', 'A moment passes.', undefined, { warnings: [e.noise] });
        return answer('succeeded', e.wait, { encounter: { ...s.encounter, covered: true } });
      }
      return answer('succeeded', 'A moment passes.', undefined, { fallback: 'You wait a moment.' });
    case 'look':
      return answer('observed', after => project(a, after).observations);
    case 'examine':
      return seen ? examine(seen) : answer('clarify', 'What do you want to examine here?');
    case 'move': {
      const route = routes(a, s).find((exit) => exit.id === proposal.target);
      if (!route)
        return answer(
          'blocked',
          canSee(a, s) ? 'There is no visible exit that way.' : "It's too dark to find your way in that direction.",
        );
      if (!canSee(a, s) && needsSight(a, s, route))
        return answer(
          'blocked',
          `You remember the passage leading ${route.label.toLowerCase()}, but it's too dark to find your footing.`,
        );
      const obstacle = firstBlocker(a, s, route.blockers);
      if (obstacle) return answer('blocked', canSee(a, s) ? obstacle.text : 'The way is blocked.', undefined,
        { consequence: needsSight(a, s, route) ? undefined : obstacle.effect });
      if (needsSight(a, s, route)) return answer('blocked', "It's too dark to explore that way without a light.");
      const active = s.encounter;
      if (active && inDanger(a, s) && room(a, route.to) !== room(a, s.location)) {
        const e = a.encounter!;
        const retreat = active.from === room(a, route.to);
        const loud = noisy(a, s);
        if (retreat && loud)
          return answer('blocked', wording(e.noise), undefined, { warnings: [e.noise] });
        if (!retreat && (!active.covered || loud)) {
          if (active.stage === 'alert') return answer('blocked', [], undefined, { captured: true });
          const warnings = loud ? [e.alert, e.noise] : [e.alert];
          return answer(
            'blocked',
            e.alert,
            { encounter: { ...active, stage: 'alert' } },
            { warnings },
          );
        }
      }
      const block = travelBlock(a, s, route.to);
      if (block) return answer('blocked', block);
      return answer('succeeded', [], undefined, { route });
    }
    case 'take': {
      if (!target) return answer('clarify', 'What do you want to take?');
      const into = target.take?.into;
      const position = s.positions[target.id];
      if (into && nearby && position.kind === 'inside' && position.container === into)
        return answer('blocked', s.positions[into].kind === 'held' ? 'It is already inside.'
          : 'It is already inside. Pick up the container to carry it.');
      const obstacle = pickupObstacle(a, s, target);
      if (obstacle) return answer('blocked', obstacle, undefined, {
        consequence: nearby && position.kind !== 'held' ? firstBlocker(a, s, target.take?.blockers)?.effect : undefined,
      });
      if (into) {
        const box = a.objects.find(o => o.id === into);
        if (!box?.portable || !box.container || s.positions[box.id].kind !== 'held')
          return answer('blocked', 'You need a suitable container in hand.');
        if (!canReachContents(a, s, box))
          return answer('blocked', 'You cannot reach inside from here.');
        const refusal = depositObstacle(box, target);
        if (refusal) return answer('blocked', refusal);
        if (box.container.capacity !== undefined && contentsCount(s.positions, box.id) >= box.container.capacity)
          return answer('blocked', 'There is no more room inside.');
        return answer('succeeded', box.container.onSuccess ?? `${target.name} placed inside the ${box.name.toLowerCase()}.`,
          { positions: transfer(target.id, { kind: 'inside', container: box.id }), focus: target.id });
      }
      return answer(
        'succeeded',
        `${target.name} added to inventory.`,
        {
          positions: transfer(target.id, { kind: 'held' }),
          focus: target.id,
        },
        { fallback: `You take the ${target.name.toLowerCase()}.` },
      );
    }
    case 'drop': {
      if (!target && !proposal.description) return answer('clarify', 'What do you want to drop?');
      if (!proposal.method || !proposal.destination) {
        const question = 'How and where do you want to put it?';
        return answer('clarify', target ? retained(question, target.id) : question);
      }
      if (!target || s.positions[target.id].kind !== 'held') return answer('blocked', 'You are not holding that.');
      if (proposal.method === 'drop' && proposal.destination === 'unknown' && !proposal.description)
        return answer('clarify', 'Where do you want to put it?');
      if (proposal.method !== 'drop' || proposal.description || proposal.destination !== 'here')
        return answer(
          'blocked',
          retained(
            proposal.method === 'throw' ? "You can't throw it there." : "You can't send it there.",
            target.id,
          ),
        );
      const obstacle = firstBlocker(a, s, target.drop?.blockers);
      if (obstacle) return answer('blocked', obstacle.text, undefined, { consequence: obstacle.effect });
      const floor = location.dropsTo ?? s.location;
      const landing = location.dropsTo && `The ${target.name.toLowerCase()} falls to the floor in ${place(a, floor).name}.`;
      return answer(
        'succeeded',
        landing || `${target.name} put down here.`,
        {
          positions: transfer(target.id, { kind: 'floor', location: floor }),
          focus: target.id,
        },
        { fallback: landing || `You drop the ${target.name.toLowerCase()}.` },
      );
    }
  }

  if (!action) throw new Error('Unknown action.');
  const { targetId } = action;
  const focus = targetId ?? null;
  const effect = singleEffect(action);
  const definitions = parametersFor(action);
  const supplied = { ...proposal.parameters };
  const transfers = movements(action);
  if (transfers.length && proposal.description) {
    const item = objectArguments(definitions, supplied)[0];
    const reason = 'That is not a supported placement.';
    return answer('blocked', item ? retained(reason, item) : reason);
  }
  // Reuse the pickup ruling so guards, timing and fallback agree with take.
  if (action.automaticPut && proposal.target === focus && typeof supplied.item === 'string' &&
      a.objects.some(o => o.id === supplied.item && o.take?.into === focus)) {
    return { ...resolve(a, previous, { kind: 'action', verb: 'take', target: supplied.item }, playerText), request: proposal };
  }
  const local = inScope(a, s, action);
  if (local && definitions) {
    for (const [key, field] of Object.entries(definitions)) {
      if (field.type !== 'object' || Object.hasOwn(supplied, key) || !field.inferFromInventory) continue;
      // A closed gate or an already accepted fare takes priority over a missing offer.
      const prior = blocked(a, s, action, field.missing ?? 'Which object do you mean?');
      if (prior && !('clarification' in prior)) return answer('blocked', prior.reason);
      const held = field.inferFromInventory.filter(id => s.positions[id].kind === 'held');
      if (!held.length) return answer('blocked', field.missing ?? 'You have nothing suitable in hand.');
      if (held.length > 1) {
        if (Object.values(definitions).some(p => p.source === 'player'))
          return answer('clarify', 'Which item do you mean? Include it with your answer.');
        return resolve(a, previous, { kind: 'clarify', options: held.map(id =>
          ({ ...proposal, target: targetId, parameters: { ...supplied, [key]: id } })) }, playerText);
      }
      supplied[key] = held[0];
    }
  }
  const resolved = definitions && local ? resolveInputs(definitions, supplied, playerText) : undefined;
  if (typeof resolved !== 'string') inputs = resolved;
  const placement = planObjects(a, s, action, inputs);
  let failed = blocked(a, s, action, resolved, placement);
  if (failed?.consequence) {
    if (targetId && !proposal.target) return answer('clarify', 'Which target do you mean?');
    const prerequisite = prerequisites(a, s, action, placement, inputs);
    if (prerequisite) failed = prerequisite;
  }
  if (failed) {
    if ('clarification' in failed) return answer('clarify', failed.clarification);
    // An unrepresentable count isn't a puzzle attempt. Preserve even pending choices.
    if (failed.overflow) return { ...answer('blocked', failed.reason, undefined, { invalidInput: true }), state: previous };
    const inferred = !local ? Object.values(definitions ?? {}).flatMap(field =>
      field.type === 'object' ? field.inferFromInventory?.filter(id => s.positions[id].kind === 'held') ?? [] : []) : [];
    const offered = objectArguments(definitions, supplied)[0] ?? (inferred.length === 1 ? inferred[0] : undefined);
    const observations = offered ? retained(failed.reason, offered) : [failed.reason];
    if (failed.event) observations.unshift(failed.event);
    const refusal = answer('blocked', observations, undefined, {
      reason: failed.reason,
      consequence: failed.consequence,
      event: failed.event ? { count: 0, description: failed.event } : undefined,
    });
    if (failed.blocker) refusal.blocker = failed.blocker;
    return refusal;
  }
  function applyGroup(group: NonNullable<Interaction['effects']>) {
    // Every guard ran on the original snapshot. No partial result, cost or
    // ending is visible until all the changes have been assembled.
    const changes: Partial<GameState> = {};
    let destination: string | undefined;
    for (const change of group) {
      if (change.type === 'moveObject') {
        if (placement.positions) changes.positions = placement.positions;
      } else if (change.type === 'movePlayer') {
        if (change.to !== s.location) destination = change.to;
      } else {
        const key = propertyPath(targetId, change.property);
        const value = change.type === 'set' ? assignment(s, change, inputs) :
          adjusted(declaration(a, key), s.properties[key] as number, change)!;
        if (s.properties[key] !== value)
          (changes.properties ??= { ...s.properties })[key] = value;
      }
    }
    if (!changes.properties && !changes.positions && !destination && s.random === previous.random)
      return answer('observed', 'It is already set that way.');
    return answer('succeeded', [], { focus, ...changes }, { destination });
  }
  if (!effect) {
    if (action.effects) return applyGroup(action.effects);
    // The loader guarantees an unconditional ending for an interaction without an effect.
    return answer('succeeded', [], { focus });
  }
  switch (effect.type) {
    case 'movePlayer':
    case 'moveObject': return applyGroup([effect]);
    case 'decrement':
    case 'increment': {
      const key = propertyPath(targetId, effect.property);
      const count = typeof inputs?.values.count === 'number' ? inputs.values.count : 1;
      const value = adjusted(declaration(a, key), s.properties[key] as number, effect, count)!;
      return answer(
        'succeeded',
        [],
        { properties: { ...s.properties, [key]: value }, focus },
        effect.type === 'increment' && effect.amount === undefined ? { event: { count } } : {},
      );
    }
    case 'discover': {
      const key = discoveryKey(ref!);
      const evidence = effect.verbatim
        ? { literal: effect.text }
        : { discovery: { observation: effect.text, guidance: effect.gmNarrationGuidance } };
      return answer(
        'observed',
        [],
        { focus, clues: s.clues.includes(key) ? s.clues : [...s.clues, key] },
        evidence,
      );
    }
    case 'set': {
      const key = propertyPath(targetId, effect.property);
      const value = assignment(s, effect, inputs);
      if (s.properties[key] === value && s.random === previous.random) {
        const subject = a.objects.find((o) => o.id === focus);
        return answer('observed', after => {
          const current = key.startsWith('player.') ? details(a, after, a.player?.status)[0] : subject && status(a, after, subject);
          return [current ?? 'It is already set that way.'];
        });
      }
      const firstUse = s.usedSetInteractions?.includes(ref!) ? undefined : effect.firstUse;
      return answer(
        'succeeded',
        [],
        {
          properties: { ...s.properties, [key]: value },
          focus,
          ...(firstUse && { usedSetInteractions: [...(s.usedSetInteractions ?? []), ref!] }),
        },
        firstUse ? { warnings: [firstUse] } : undefined,
      );
    }
  }
}
