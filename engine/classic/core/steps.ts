import type { Adventure, Condition, Warning } from '../format/adventure.ts';
import {
  bindSelf, eligibleNeighbors, stageRules, stepPosition, type AutoEffect, type FixtureMove, type StepCondition,
  type StepConditions, type StepEffect, type StepRule, type StepResult,
} from '../format/steps.ts';
import { assignEffect, canSee, hasLight, holds, objectLocation, type GameState } from './game.ts';
import { place, room } from './locations.ts';
import { draw } from './random.ts';
import { commitPlacements, planTransfers, type StepComparison } from './transfers.ts';

type Step = { verb: string; targetId?: string; result: StepResult; traveled: boolean };
type Context = { a: Adventure; state: GameState; here: string } & (
  | { destination: string; step?: never }
  | { destination?: never; step: Step }
);

function test(ctx: Context, check: StepCondition, self?: string): boolean {
  const { a, state, here } = ctx;
  if ('system.hasLight' in check) return hasLight(a, state) === check['system.hasLight'];
  if ('system.canSee' in check) return canSee(a, state) === check['system.canSee'];
  if ('system.traveled' in check) return ctx.step?.traveled === check['system.traveled'];
  if ('system.destinationDark' in check || 'system.canSeeDestination' in check) {
    // Only the viewpoint changes. No entry, timer, movement history or draws.
    const there = { ...state, location: ctx.destination! };
    return 'system.destinationDark' in check
      ? !hasLight(a, there) === check['system.destinationDark']
      : canSee(a, there) === check['system.canSeeDestination'];
  }
  if ('count' in check) {
    const { objects, atLeast, if: guard } = check.count;
    let total = 0;
    for (const id of objects) if (matches(ctx, guard, id) && ++total >= atLeast) return true;
    return false;
  }
  if ('system.action' in check) {
    const verbs = check['system.action'];
    return typeof verbs === 'object' && ('in' in verbs ? verbs.in.includes(ctx.step!.verb) :
      'notIn' in verbs && !verbs.notIn.includes(ctx.step!.verb));
  }
  if ('system.targetId' in check) {
    const ids = check['system.targetId'];
    const target = ctx.step?.targetId;
    if (typeof ids === 'object' && ('in' in ids || 'notIn' in ids)) {
      if (!target) return false;
      const match = (id: string) => bindSelf(id, self) === target;
      return 'in' in ids ? ids.in.some(match) : !ids.notIn.some(match);
    }
  }
  if ('system.result' in check) {
    const results = check['system.result'];
    if (typeof results === 'object' && ('in' in results || 'notIn' in results)) {
      const result = ctx.step!.result;
      return 'in' in results ? results.in.includes(result) : !results.notIn.includes(result);
    }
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
    return !!actual && room(a, actual) === (expected === 'here' ? here : room(a, ctx.destination!));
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
export function pickupTriggersRule(a: Adventure, state: GameState, targetId: string) {
  if (!a.world?.onStepResolved) return false;
  const ctx: Context = { a, state, here: room(a, state.location),
    step: { verb: 'take', result: 'succeeded', targetId, traveled: false } };
  return a.world.onStepResolved.some(stage => (stage.forEach ?? [undefined]).some(self =>
    matches(ctx, stage.if, self) && stageRules(stage).some(rule => matches(ctx, rule.if, self))));
}

export function travelBlock(a: Adventure, state: GameState, to: string) {
  if (!a.world?.onMoveAttempt) return;
  const ctx = { a, state, here: room(a, state.location), destination: to };
  for (const rule of a.world.onMoveAttempt) {
    if (!(rule.forEach ?? [undefined]).some(id => matches(ctx, rule.if, id))) continue;
    if (rule.result === 'allowed') return;
    // A remembered path does not reveal the character now guarding it.
    return canSee(a, state) ? rule.text : 'The way is blocked.';
  }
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
export function resolveSteps(a: Adventure, state: GameState, step: Step, comparison: StepComparison) {
  const events: Warning[] = [];
  if (!a.world?.onStepResolved && !a.world?.onMoveAttempt) return events;
  const ctx = { a, state, here: room(a, state.location), step };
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
    const rules = stageRules(stage);
    for (const self of stage.forEach ?? [undefined]) {
      if (!matches(ctx, stage.if, self)) continue;
      const rule = rules.find(entry => matches(ctx, entry.if, self));
      if (rule) selected.push({ self, rule, effects: rule.effects ?? (rule.effect ? [rule.effect] : []) });
    }
    if (!selected.length) continue;
    // Check portable transfers before any random choice. A bad group
    // contributes no property writes, character moves, messages or draws.
    const groups = selected.map(({ effects }) => effects.filter((e): e is AutoEffect => !fixtureMove(e)));
    const plan = planTransfers(a, state, groups, c => holds(a, state, c));
    let positions: GameState['positions'] | undefined = plan.positions;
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
          // A neighbor search at a dead end has not advanced the patrol.
          if (!('neighbor' in effect.to) || next !== start) remember(id, start);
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
