import type { Adjustment, Adventure, Interaction } from './adventure.ts';

export type Value = boolean | number;
export type BooleanAssignment = boolean | { brnd: number };
export type SetValue = BooleanAssignment | number | { rnd: [number, number] };
export type Property = Value | { initial: number; min?: number; max?: number; threshold?: number; label?: string };
export const comparisons = ['==', '>', '>=', '<', '<=', 'crosses'] as const;
type Operator = typeof comparisons[number];
export type Comparison = { becomes: Value } | { [K in Operator]: Record<K, number | 'threshold' | 'max'> }[Operator];

export function initial(property: Property): Value {
  return typeof property === 'object' ? property.initial : property;
}

export function propertyPath(target: string | undefined, property: string): string {
  return target === undefined || property.includes('.') ? property : target + '.' + property;
}

// A shared mechanism may be incremented locally and by a second, remote control.
export function writes(action: Interaction, key: string): boolean {
  const changes = action.effects ?? (action.effect ? [action.effect] : []);
  return changes.some(change => (change.type === 'set' || change.type === 'increment' || change.type === 'decrement') &&
    propertyPath(action.targetId, change.property) === key);
}

export function declaration(a: Adventure, key: string): Property {
  const [owner, name] = key.split('.');
  const source = owner === 'world' && a.world ? a.world : owner === 'player' ? a.player : a.objects.find(o => o.id === owner) ?? a.locations.find(l => l.id === owner);
  return source!.properties![name];
}

export function matchesProperty(a: Adventure, key: string, value: Value, expected: Value | Comparison, before?: Value) {
  if (typeof expected !== 'object') return value === expected;
  if ('becomes' in expected) return before !== undefined && before !== value && value === expected.becomes;
  const [[operator, operand]] = Object.entries(expected) as [Operator, number | 'threshold' | 'max'][];
  if (typeof value !== 'number') return false;
  let n: number;
  if (operand === 'threshold' || operand === 'max') {
    const property = declaration(a, key);
    if (typeof property !== 'object' || property[operand] === undefined) return false;
    n = property[operand];
  } else n = operand;
  switch (operator) {
    case '==': return value === n;
    case '>': return value > n;
    case '>=': return value >= n;
    case '<': return value < n;
    case '<=': return value <= n;
    case 'crosses': return typeof before === 'number' && before < n && value >= n;
  }
}

// A counted call must fit exactly. Fixed adjustments saturate at their declared bounds.
export function adjusted(property: Property, value: number, effect: Adjustment, count = 1): number | undefined {
  const { min = 0, max = Number.MAX_SAFE_INTEGER } = typeof property === 'object' ? property : {};
  if (effect.amount === 'max') return max;
  if (effect.type === 'decrement') return Math.max(min, value - (effect.amount ?? 1));
  if (effect.amount === undefined) return count > max - value ? undefined : value + count;
  return value + Math.min(max - value, effect.amount);
}
