import { play, type Action, type Adventure, type GameMaster, type GameState, type Proposal } from '../../../engine/classic/index.ts';

type Operation = Action | Extract<Proposal, { kind: 'hint' | 'clarify' | 'cancel' }> |
  { kind: 'inspect'; subject: 'scene' | 'inventory'; target?: string };

export function action(verb: string, target?: string, args: Omit<Action, 'kind' | 'verb' | 'target'> = {}): Action {
  return { kind: 'action', verb, ...(target !== undefined && { target }), ...args };
}

export function operations(...steps: Operation[]): GameMaster {
  return {
    async converse(_input, perform) {
      for (const step of steps) if (perform(step).stop) break;
      return steps.length ? '' : 'Nothing happens.';
    },
  };
}

export type TestTurn = string | { text: string; steps: Operation[] };

export function turn(text: string, ...steps: Operation[]): TestTurn {
  return { text, steps };
}

export function playTurn(adventure: Adventure, state: GameState, turn: TestTurn) {
  if (typeof turn === 'string') return play(adventure, state, turn, operations());
  return play(adventure, state, turn.text, operations(...turn.steps));
}
