import { parametersFor, type Inputs, type Parameter, type ParameterValue, type Parameters } from '../format/parameters.ts';
import type { Condition, Interaction } from '../format/adventure.ts';
import type { SetValue } from '../format/properties.ts';
import { draw } from './random.ts';
import { normalizeAnswer, suppliedAnswer } from './answers.ts';

// Only declarations go to the model. Never publish answers, guards or failure messages.
export function publicParameters(action: Interaction) {
  const definitions = parametersFor(action);
  if (!definitions) return;
  return Object.fromEntries(Object.entries(definitions).map(([key, { missing, match, inferFromInventory, ...publicFields }]) =>
    [key, structuredClone(publicFields)]));
}

export type ActionInputs = { definitions: Parameters; values: Inputs };

// The tool boundary already checked every supplied value against the chosen verb.
export function resolveInputs(definitions: Parameters, supplied: Inputs | undefined, text: string): ActionInputs | string {
  const values: Inputs = {};
  for (const [name, field] of Object.entries(definitions)) {
    const value = supplied && Object.hasOwn(supplied, name) ? supplied[name] : field.default;
    if (value === undefined || (field.source === 'player' &&
      (typeof value !== 'string' || !suppliedAnswer(text, value))))
      return field.missing ?? `What value do you want for ${name}?`;
    values[name] = value;
  }
  return { definitions, values };
}

function compare(field: Parameter, value: ParameterValue, expected: unknown) {
  const equal = (other: unknown): boolean => {
    if (Array.isArray(value)) return Array.isArray(other) && value.length === other.length &&
      value.every((entry, index) => entry === other[index]);
    if (field.source === 'player' && typeof value === 'string' && typeof other === 'string')
      return normalizeAnswer(value, field.match ?? 'exact') === normalizeAnswer(other, field.match ?? 'exact');
    return value === other;
  };
  if (!expected || typeof expected !== 'object' || Array.isArray(expected)) return equal(expected);
  const [[operator, operand]] = Object.entries(expected);
  switch (operator) {
    case '==': return equal(operand);
    case '!=': return !equal(operand);
    case 'in': return operand.some(equal);
    case 'notIn': return !operand.some(equal);
    case '>': return value > operand;
    case '>=': return value >= operand;
    case '<': return value < operand;
    case '<=': return value <= operand;
    default: throw new Error('Unknown parameter comparison');
  }
}

export function matchesInput(test: Condition, inputs: ActionInputs) {
  const [[key, expected]] = Object.entries(test);
  const name = key.slice('parameters.'.length);
  return compare(inputs.definitions[name], inputs.values[name], expected);
}

export function assignment(state: { random?: string }, change: { value?: SetValue; valueFrom?: string }, inputs?: ActionInputs) {
  if (typeof change.value === 'object') return draw(state, change.value);
  if (change.valueFrom === undefined) return change.value!;
  const value = inputs?.values[change.valueFrom.slice('parameters.'.length)];
  if (typeof value !== 'boolean' && typeof value !== 'number') throw new Error('Missing checked effect input');
  return value;
}
