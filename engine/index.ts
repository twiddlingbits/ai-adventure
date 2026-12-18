import { actionLabel, briefing, resolve, scene } from './core/game.ts';
import type { GameState } from './core/game.ts';
import type { Adventure } from './format/adventure.ts';
import { validateProposal } from './gm/contract.ts';
import type { GameMaster } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';

export { initialState, scene } from './core/game.ts';
export type { GameState } from './core/game.ts';
export type { Adventure, Verb } from './format/adventure.ts';
export type { Action, Briefing, GameMaster, InterpretationInput, NarrationInput, Proposal, Scene } from './gm/contract.ts';
export { scriptedGM } from './gm/scripted.ts';

export async function play(adventure: Adventure, state: GameState, text: string, gm: GameMaster): Promise<{ state: GameState; reply: string }> {
  const command = text.trim();
  if (state.won) return { state, reply: 'Your journey is complete. Choose Play again to begin a new run.' };
  switch (command.toUpperCase()) {
    case 'HELP':
      return { state, reply: 'Classic mode follows the adventure’s rules. Try one action in your own words. For example, type LOOK, ask what you can see, or say which way you want to go. INVENTORY shows what you carry. RESTART offers a new run.' };
    case 'INVENTORY': {
      const inventory = scene(adventure, state).inventory;
      return { state, reply: inventory.length ? `You are carrying ${inventory.join(', ')}.` : 'You are carrying nothing.' };
    }
    case 'RESTART': return { state, reply: 'Choose Play again to start a new run.' };
  }

  const selection = command.toLowerCase().replace(/[.!]+$/, '');
  const ordinal = ['first', 'second', 'third'].indexOf(selection);
  const selected = /^\d$/.test(selection) ? state.pending[Number(selection) - 1] : state.pending[ordinal];
  const choices = state.pending.filter(option => actionLabel(adventure, option).toLowerCase() === selection || option.verb === selection);
  const interpreted = selected ?? (choices.length === 1 ? choices[0] : undefined) ??
    await gm.interpret({ text: command, briefing: briefing(adventure, state) });
  const proposal = validateProposal(interpreted);
  const turn = resolve(adventure, state, proposal);
  if (!gm.narrate) return turn;

  const reply = await narrate(adventure, gm, {
    text: command, briefing: briefing(adventure, turn.state), consequence: turn.reply, accents: [...adventure.accents],
  });
  return { state: turn.state, reply };
}
