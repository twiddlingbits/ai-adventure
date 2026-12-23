import type { Adventure, AdventureObject, Conditions } from '../format/adventure.ts';
import type { AutoEffect, AutoMove } from '../format/steps.ts';
import { initial } from '../format/properties.ts';
import type { GameState } from './game.ts';

type Position = GameState['positions'][string];
export type StepComparison = GameState & { removed?: Set<string> };

export function depositObstacle(box: AdventureObject, item: AdventureObject) {
  if (box.id === item.id || item.container) return 'That cannot go inside a container.';
  if (box.container?.accepts && !box.container.accepts.includes(item.id))
    return 'That does not belong in the ' + box.name.toLowerCase() + '.';
}

export function contentsCount(positions: GameState['positions'], box: string) {
  return Object.values(positions).filter(p => p.kind === 'inside' && p.container === box).length;
}

export function placementFor(to: AutoMove['to'], here: string): Position {
  if ('system' in to) {
    if (to.system === 'inventory') return { kind: 'held' };
    if (to.system === 'here') return { kind: 'floor', location: here };
    return { kind: 'offstage' };
  }
  return 'inside' in to ? { kind: 'inside', container: to.inside } : { kind: 'floor', location: to.location };
}

// Commit an accepted group's final placements. Containers cannot nest, so
// only items still inside a departing container leave play with it.
export function commitPlacements(a: Adventure, state: GameState, positions: GameState['positions'], comparison: StepComparison) {
  const resets: GameState['properties'] = {};
  for (const item of a.objects) {
    if (!item.portable) continue;
    const next = positions[item.id];
    if (next.kind === 'inside' && positions[next.container].kind === 'offstage')
      positions[item.id] = { kind: 'offstage' };
    if ((state.positions[item.id].kind === 'offstage') === (positions[item.id].kind === 'offstage')) continue;
    if (positions[item.id].kind === 'offstage') (comparison.removed ??= new Set()).add(item.id);
    for (const [key, value] of Object.entries(item.properties ?? {})) resets[item.id + '.' + key] = initial(value);
  }
  state.positions = positions;
  if (Object.keys(resets).length) {
    state.properties = { ...state.properties, ...resets };
    // Compare later ticks to the new copy's defaults. Never mutate the undo snapshot.
    comparison.properties = { ...comparison.properties, ...resets };
  }
}

function matchesSource(s: GameState, item: AdventureObject, from: AutoMove['from']) {
  const p = s.positions[item.id];
  if ('inside' in from) return p.kind === 'inside' && p.container === from.inside;
  if ('system' in from && from.system === 'inventory') return p.kind === 'held';
  if ('system' in from && from.system === 'offstage') return p.kind === 'offstage';
  if ('system' in from && from.system === 'anyRoom')
    return p.kind === 'floor' || p.kind === 'placed' || (p.kind === 'initial' && item.startingLocation !== undefined);
  const where = 'system' in from ? s.location : from.location;
  return p.kind === 'initial' ? item.startingLocation === where :
    (p.kind === 'floor' || p.kind === 'placed') && p.location === where;
}

type Move = { item: AdventureObject; next: Position };

// Select everything against the original snapshot. A required transfer that
// would leave an object exactly where it is cannot trigger a success notice.
function select(a: Adventure, s: GameState, effects: AutoEffect[], matches: (c: Conditions) => boolean) {
  const moves: Move[] = [];
  for (const effect of effects) {
    if (effect.type !== 'moveObject' && effect.type !== 'moveObjects') continue;
    const next = placementFor(effect.to, s.location);
    const items = effect.type === 'moveObjects' && effect.all ? a.objects.filter(o => o.portable) :
      (effect.type === 'moveObject' ? [effect.objectId] : effect.objectIds).map(id => a.objects.find(o => o.id === id)!);
    const start = moves.length;
    for (const item of items) {
      if (effect.type === 'moveObject') {
        if (!matchesSource(s, item, effect.from)) return;
      } else if (!effect.from.some(source => matchesSource(s, item, source)) ||
        effect.except?.some(e => e.objectId === item.id && matches(e.if))) continue;
      if (!item.portable || (next.kind === 'held' && item.take?.into)) return;
      if (next.kind === 'held' && matchesSource(s, item, { system: 'inventory' }) ||
          next.kind === 'floor' && matchesSource(s, item, { location: next.location }) ||
          next.kind === 'inside' && matchesSource(s, item, { inside: next.container })) continue;
      moves.push({ item, next });
    }
    if (moves.length === start) return;
  }
  return moves;
}

// Capacity is checked after simultaneous departures. Reject every group
// overfilling a box, then check again since a rejected departure frees no space.
export function planTransfers(a: Adventure, s: GameState, groups: AutoEffect[][], matches: (c: Conditions) => boolean) {
  const selections = groups.map(effects => select(a, s, effects, matches));
  let positions: GameState['positions'] | undefined;
  let rejected: boolean;
  do {
    rejected = false;
    positions = undefined;
    for (const moves of selections) {
      for (const { item, next } of moves ?? []) (positions ??= { ...s.positions })[item.id] = next;
    }
    if (!positions) break;
    for (const [i, moves] of selections.entries()) {
      for (const { item, next } of moves ?? []) {
        if (next.kind !== 'inside') continue;
        const box = a.objects.find(o => o.id === next.container)!;
        const capacity = box.container?.capacity;
        const destination = positions[box.id].kind;
        if (!box.container || depositObstacle(box, item) || destination === 'offstage' ||
            (box.id === item.take?.into && destination !== 'held') ||
            (capacity && contentsCount(positions, box.id) > capacity)) {
          selections[i] = undefined;
          rejected = true;
          break;
        }
      }
    }
  } while (rejected);
  return { positions, selections };
}
