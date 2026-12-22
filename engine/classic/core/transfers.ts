import type { Adventure, AdventureObject, Conditions } from '../format/adventure.ts';
import type { AutoEffect, AutoMove } from '../format/roaming.ts';
import type { GameState } from './game.ts';

type Position = GameState['positions'][string];

export function depositObstacle(box: AdventureObject, item: AdventureObject) {
  if (box.id === item.id || item.container) return 'That cannot go inside a container.';
  if (box.container?.accepts && !box.container.accepts.includes(item.id))
    return 'That does not belong in the ' + box.name.toLowerCase() + '.';
}

export function contentsCount(positions: GameState['positions'], box: string) {
  return Object.values(positions).filter(p => p.kind === 'inside' && p.container === box).length;
}

export function placementFor(to: AutoMove['to'], here: string): Position {
  if (to === 'inventory') return { kind: 'held' };
  if (to === 'here') return { kind: 'floor', location: here };
  if (typeof to === 'string') return { kind: to };
  return 'inside' in to ? { kind: 'inside', container: to.inside } : { kind: 'floor', location: to.location };
}

function matchesSource(s: GameState, item: AdventureObject, from: AutoMove['from']) {
  const p = s.positions[item.id];
  if (from === 'inventory') return p.kind === 'held';
  if (from === 'offstage') return p.kind === 'initial' && !item.startingLocation;
  if (typeof from === 'object' && 'inside' in from) return p.kind === 'inside' && p.container === from.inside;
  const where = from === 'here' ? s.location : from.location;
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
    const items = effect.type === 'moveObject' ? [effect.objectId] : effect.objectIds;
    const start = moves.length;
    for (const id of items) {
      const item = a.objects.find(o => o.id === id)!;
      if (effect.type === 'moveObject') {
        if (!matchesSource(s, item, effect.from)) return;
      } else if (!effect.from.some(source => matchesSource(s, item, source)) ||
        effect.except?.some(e => e.objectId === id && matches(e.if))) continue;
      if (!item.portable || (next.kind === 'held' && item.take?.into)) return;
      if (next.kind === 'held' && matchesSource(s, item, 'inventory') ||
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
        if (!box.container || depositObstacle(box, item) || destination === 'consumed' || destination === 'lost' ||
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
