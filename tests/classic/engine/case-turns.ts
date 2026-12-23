import { catalogJSON } from "../../../game-server/shared/adventure-folder.mjs";
import { readFileSync } from 'node:fs';
import { operation } from '../../../game-server/classic/ai/callable.ts';
import type { Action } from '../../../engine/classic/index.ts';
import type { TestTurn } from './operations.ts';

// Engine tests supply their own assertions. Keep bare shortcuts as player text.
export function caseTurns(story: string, route: string): TestTurn[] {
  const path = story + "/tests/" + route + ".case.json";
  const { turns } = story.startsWith("catalog/")
    ? catalogJSON("classic/" + path.slice(8))
    : JSON.parse(readFileSync(new URL("../../../examples/classic/" + path, import.meta.url), "utf8"));
  return turns.map(({text, steps}: {text: string; steps?: Record<string, unknown>[]}) =>
    steps ? {text, steps: steps.map(args => operation({name: 'attempt_action', args}) as Action)} : text);
}
