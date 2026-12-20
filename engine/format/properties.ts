import type { Adventure, Interaction } from './adventure.ts';

export type Value = boolean | number;
export type Property = Value | { initial: number; threshold: number };
export const comparisons = ['eq', 'gt', 'gte', 'lt', 'lte', 'crosses'] as const;
type Operator = typeof comparisons[number];
export type Comparison = { [K in Operator]: Record<K, number | 'threshold'> }[Operator];

export function initial(property: Property): Value {
  return typeof property === 'object' ? property.initial : property;
}

export function propertyPath(target: string, property: string): string {
  return property.includes('.') ? property : target + '.' + property;
}

// A shared mechanism may be incremented locally and by a second, remote control.
export function writes(action: Interaction, key: string): boolean {
  const changes = action.effects ?? (action.effect ? [action.effect] : []);
  return changes.some(change => (change.type === 'set' || change.type === 'increment') &&
    propertyPath(action.targetId, change.property) === key);
}

export function declaration(a: Adventure, key: string): Property {
  const [owner, name] = key.split('.');
  return a.objects.find(o => o.id === owner)!.properties![name];
}

export function matchesProperty(a: Adventure, key: string, value: Value, expected: Value | Comparison, before?: Value) {
  if (typeof expected !== 'object') return value === expected;
  const [[operator, operand]] = Object.entries(expected) as [Operator, number | 'threshold'][];
  if (typeof value !== 'number') return false;
  let n = operand;
  if (n === 'threshold') {
    const property = declaration(a, key);
    if (typeof property !== 'object') return false;
    n = property.threshold;
  }
  switch (operator) {
    case 'eq': return value === n;
    case 'gt': return value > n;
    case 'gte': return value >= n;
    case 'lt': return value < n;
    case 'lte': return value <= n;
    case 'crosses': return typeof before === 'number' && before < n && value >= n;
  }
}
