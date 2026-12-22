import type { Adventure, Condition, Warning } from '../format/adventure.ts';
import {
  bindSelf, eligibleNeighbors, stepPosition, type AutoEffect, type FixtureMove, type StepCondition,
  type StepConditions, type StepEffect, type StepRule,
} from '../format/steps.ts';
import { assignEffect, holds, objectLocation, type GameState } from './game.ts';
import { place, room } from './locations.ts';
import { draw } from './random.ts';
import { commitPlacements, planTransfers, type StepComparison } from './transfers.ts';

type Context = { a: Adventure; state: GameState; here: string; verb?: string; destination?: string };

function test(ctx: Context, check: StepCondition, self?: string): boolean {
  const { a, state, here } = ctx;
  if ('count' in check) {
    const { objects, min, if: guard } = check.count;
    let total = 0;
    for (const id of objects) if (matches(ctx, guard, id) && ++total >= min) return true;
    return false;
  }
  if ('system.action' in check) {
    const verbs = check['system.action'];
    return typeof verbs === 'object' && ('in' in verbs ? verbs.in.includes(ctx.verb!) :
      'notIn' in verbs && !verbs.notIn.includes(ctx.verb!));
  }
  if ('system.here' in check) {
    const area = check['system.here'];
    return typeof area === 'object' && ('in' in area ? a.world!.lists![area.in].includes(here) :
      'notIn' in area && !a.world!.lists![area.notIn].includes(here));
  }
  const [[field, value]] = Object.entries(check);
  if (stepPosition(field, value)) {
    const [id, key] = bindSelf(field, self).split('.');
    const actual = key === 'previousLocation' ? state.previousLocations?.[id] : objectLocation(a, state, id);
    const expected = (value as { system: string }).system;
    if (expected === 'offstage') return actual === undefined;
    return !!actual && room(a, actual) === (expected === 'here' ? here : ctx.destination);
  }
  // Delegate all ordinary predicates to the same evaluator as other hooks.
  const bound = self ? Object.fromEntries(Object.entries(check).map(([key, entry]) =>
    [bindSelf(key, self), typeof entry === 'string' ? bindSelf(entry, self) : entry])) : check;
  return holds(a, state, bound as Condition);
}

function matches(ctx: Context, guard: StepConditions | undefined, self?: string): boolean {
  return !guard || (Array.isArray(guard) ? guard : [guard]).every(clause =>
    'anyOf' in clause ? clause.anyOf.some(option => test(ctx, option, self)) : test(ctx, clause, self));
}

// A direct transfer may fold in a pickup only if that pickup cannot fire
// a step rule. Check eligibility without drawing or advancing anything.
export function pickupTriggersRule(a: Adventure, state: GameState) {
  if (!a.world?.onStepResolved) return false;
  const ctx = { a, state, here: room(a, state.location), verb: 'take' };
  return a.world.onStepResolved.some(stage => (stage.forEach ?? [undefined]).some(self =>
    matches(ctx, stage.if, self) && stage.rules.some(rule => matches(ctx, rule.if, self))));
}

export function travelBlock(a: Adventure, state: GameState, to: string) {
  if (!a.world?.travelBlockers) return;
  const ctx = { a, state, here: room(a, state.location), destination: room(a, to) };
  for (const rule of a.world.travelBlockers)
    if ((rule.forEach ?? [undefined]).some(id => matches(ctx, rule.if, id))) return rule.text;
}

function destination(ctx: Context, to: FixtureMove['to'], from: string | undefined, self?: string) {
  const { a, state, here } = ctx;
  if ('location' in to) return to.location;
  if ('system' in to) return to.system === 'here' ? here : undefined;
  const lists = a.world!.lists!;
  if ('sequence' in to) {
    const index = state.properties[bindSelf(to.index, self)] as number;
    return lists[to.sequence][index];
  }
  if (!from) return;
  const routes = to.routes && Object.hasOwn(to.routes, from) ? to.routes[from] : place(a, from).routes.map(route => route.to);
  const options = eligibleNeighbors(lists[to.neighbor], from, routes);
  if (options.length < 2) return options[0] ?? from;
  const avoid = to.avoid && state.previousLocations?.[bindSelf(to.avoid, self).split('.')[0]];
  const choices = options.filter(id => id !== avoid);
  return choices.length === 1 ? choices[0] : choices[draw(state, { rnd: [0, choices.length - 1] }) as number];
}

function fixtureMove(effect: StepEffect): effect is FixtureMove {
  return effect.type === 'moveObject' && !('from' in effect);
}

type Match = { self?: string; rule: StepRule; effects: StepEffect[] };

// Each stage sees one snapshot. In particular, a later subject cannot see
// or react to a move made by an earlier subject until the next stage.
export function resolveSteps(a: Adventure, state: GameState, verb: string, comparison: StepComparison) {
  const events: Warning[] = [];
  if (!a.world?.onStepResolved && !a.world?.travelBlockers) return events;
  const ctx = { a, state, here: room(a, state.location), verb };
  const moved = new Set<string>();
  let previous: GameState['previousLocations'];
  function remember(id: string, start?: string) {
    if (moved.has(id)) return;
    moved.add(id);
    if (!start && !state.previousLocations?.[id]) return;
    previous ??= { ...state.previousLocations };
    if (start) previous[id] = room(a, start);
    else delete previous[id];
  }
  // A player action can move a fixture before the first world stage.
  if (state.positions !== comparison.positions) {
    for (const { id, portable } of a.objects) {
      if (!portable && state.positions[id] !== comparison.positions[id])
        remember(id, objectLocation(a, comparison, id));
    }
    if (previous) state.previousLocations = previous;
  }
  for (const stage of a.world.onStepResolved ?? []) {
    const selected: Match[] = [];
    for (const self of stage.forEach ?? [undefined]) {
      if (!matches(ctx, stage.if, self)) continue;
      const rule = stage.rules.find(entry => matches(ctx, entry.if, self));
      if (rule) selected.push({ self, rule, effects: rule.effects ?? (rule.effect ? [rule.effect] : []) });
    }
    if (!selected.length) continue;
    // Check portable transfers before any random choice. A bad group
    // contributes no property writes, character moves, messages or draws.
    const groups = selected.map(({ effects }) => effects.filter((e): e is AutoEffect => !fixtureMove(e)));
    const plan = planTransfers(a, state, groups, c => holds(a, state, c));
    let positions = plan.positions;
    const writes: GameState['properties'] = {};
    previous = undefined;
    for (const [i, { self, rule, effects }] of selected.entries()) {
      if (!plan.selections[i]) continue;
      for (const effect of effects) {
        if (fixtureMove(effect)) {
          const id = bindSelf(effect.objectId, self);
          const item = a.objects.find(o => o.id === id)!;
          const from = objectLocation(a, state, id) ?? ('neighbor' in effect.to && item.initiallyHidden ? item.startingLocation : undefined);
          const start = from && room(a, from);
          const next = destination(ctx, effect.to, start, self);
          remember(id, start);
          (positions ??= { ...state.positions })[id] = next ? { kind: 'placed', location: next }
            : { kind: item.startingLocation && !item.initiallyHidden ? 'offstage' : 'initial' };
        } else if ('property' in effect) {
          assignEffect(a, state, writes, 'world', { ...effect, property: bindSelf(effect.property, self) });
        }
      }
      if (rule.text) events.push({ text: rule.text, interrupt: rule.interrupt });
    }
    if (previous) state.previousLocations = previous;
    if (Object.keys(writes).length) state.properties = { ...state.properties, ...writes };
    if (positions) commitPlacements(a, state, positions, comparison);
  }
  return events;
}
