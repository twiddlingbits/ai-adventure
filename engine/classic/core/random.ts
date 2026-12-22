import type { SetValue } from '../format/properties.ts';

// SplitMix64. Store just the cursor as a decimal string so ordinary JSON
// snapshots preserve all 64 bits and cannot share a mutable generator.
type Draft = { random?: string };
const range = 1n << 64n;
const mask = range - 1n;

function next(state: Draft) {
  let x = (BigInt(state.random!) + 0x9e3779b97f4a7c15n) & mask;
  state.random = x.toString();
  x = ((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n) & mask;
  x = ((x ^ (x >> 27n)) * 0x94d049bb133111ebn) & mask;
  return x ^ (x >> 31n);
}

// Reject the short final interval to give every result the same probability.
// Even a one-value interval or a guaranteed Boolean consumes a draw.
function below(state: Draft, size: bigint) {
  const end = range - range % size;
  let value = next(state);
  while (value >= end) value = next(state);
  return Number(value % size);
}

export function draw(state: Draft, value: Exclude<SetValue, number | boolean>) {
  if ('brnd' in value) return below(state, 100n) < value.brnd;
  const [min, max] = value.rnd;
  return min + below(state, BigInt(max - min) + 1n);
}
