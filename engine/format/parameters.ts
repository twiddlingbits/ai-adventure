import type { Condition, Interaction } from './adventure.ts';

export type ParameterValue = string | boolean | number | string[];
export type Inputs = Record<string, ParameterValue>;
export type Parameters = Record<string, Parameter>;

export interface Parameter {
  type: 'string' | 'integer' | 'boolean' | 'array' | 'object';
  gmInputGuidance?: string;
  required?: true;
  missing?: string;
  default?: ParameterValue;
  min?: number;
  max?: number;
  enum?: string[];
  items?: { type: 'string'; enum: string[] };
  source?: 'player';
  match?: 'exact' | 'concept';
  inferFromInventory?: string[];
}

export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value) && value !== 'constructor';
}

// Only a single, counted increment has an implicit input. Its declaration
// participates in the same validation and public schema as authored inputs.
export function parametersFor(action: Interaction): Parameters | undefined {
  if (action.effect?.type !== 'increment' || action.effect.amount !== undefined) return action.parameters;
  return {
    ...action.parameters,
    count: { type: 'integer', min: 1, default: 1, gmInputGuidance: 'Number of repetitions of this action.' },
  };
}

// A literal answer still needs evidence from the current command at play time.
export function validInput(p: Parameter, v: unknown): v is ParameterValue {
  switch (p.type) {
    case 'object':
      return isId(v);
    case 'string':
      return typeof v === 'string' && !!v.trim() && v.length <= 80 && (!p.enum || p.enum.includes(v));
    case 'integer':
      return typeof v === 'number' && Number.isSafeInteger(v) && v >= (p.min ?? 0) && (p.max === undefined || v <= p.max);
    case 'boolean':
      return typeof v === 'boolean';
    case 'array':
      return Array.isArray(v) && v.length >= 1 && v.length <= 32 && v.every(item => p.items?.enum.includes(item));
  }
}

export function isParameterTest(c: Condition): boolean {
  return Object.keys(c).some(key => key.startsWith('parameters.'));
}
