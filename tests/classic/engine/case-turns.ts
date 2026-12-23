import { readFileSync } from 'node:fs';
import { operation } from '../../../backend/classic/ai/callable.ts';
import type { Action } from '../../../engine/classic/index.ts';
import type { TestTurn } from './operations.ts';

// Engine tests supply their own assertions. Keep bare shortcuts as player text.
export function caseTurns(story: string, route: string): TestTurn[] {
  const dir = story.startsWith("catalog/") ? "catalog/classic/" + story.slice(8) : "adventures/classic/" + story;
  const path = new URL(`../../../${dir}/tests/${route}.case.json`, import.meta.url);
  const { turns } = JSON.parse(readFileSync(path, 'utf8'));
  return turns.map(({text, steps}: {text: string; steps?: Record<string, unknown>[]}) =>
    steps ? {text, steps: steps.map(args => operation({name: 'attempt_action', args}) as Action)} : text);
}
