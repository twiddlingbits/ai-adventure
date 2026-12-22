import { isId } from './parameters.ts';

export function check(ok: unknown, path: string, reason: string): asserts ok {
  if (!ok) throw new Error(`Invalid adventure at ${path}: ${reason}.`);
}

export function record(value: unknown, path: string) {
  check(value && typeof value === 'object' && !Array.isArray(value), path, 'expected an object');
  return value;
}

export function fields(value: unknown, path: string, names: string) {
  for (const key of Object.keys(record(value, path)))
    check(names.split(' ').includes(key), path + '.' + key, 'unknown field');
}

export function text(value: unknown, path: string, limit = 500) {
  check(typeof value === 'string' && value.trim(), path, 'expected non-empty text');
  check(value.length <= limit, path, `expected at most ${limit} characters`);
}

export function list<T>(value: T[], path: string): T[] {
  check(Array.isArray(value), path, 'expected a list written as a JSON array');
  return value;
}

export function integer(value: unknown, path: string): asserts value is number {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0, path, 'expected a nonnegative safe integer without quotes');
}

export function id(value: unknown, path: string) {
  check(isId(value), path, 'invalid ID');
}
