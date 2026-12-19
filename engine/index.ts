import { actionLabel, briefing, narrationFacts, resolve, scene } from './core/game.ts';
import type { GameState } from './core/game.ts';
import type { Adventure } from './format/adventure.ts';
import { validateProposal } from './gm/contract.ts';
import type { GameMaster } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import { clarifyUse, mentions } from './gm/scripted.ts';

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
  const before = briefing(adventure, state);
  const interpreted = selected ?? (choices.length === 1 ? choices[0] : undefined) ??
    clarifyUse(command, before) ?? await gm.interpret({ text: command, briefing: before });
  let proposal = validateProposal(interpreted);
  // A legal move is still the wrong move when the player only asked about it.
  // Preserve observation requests, including "What does the inscription say?"
  const speech = /^(?:i\s+)?(?:say|shout|yell|whisper|quote|tell)\b|^["“‘']/i.test(command);
  const question = /\?$|^(?:if|what if|suppose|could i|would i|can i|should i|is it possible)\b/i.test(command);
  if (proposal.kind === 'action' && (speech || (question && !['look', 'examine'].includes(proposal.verb)))) {
    proposal = speech ? { kind: 'unsupported' } : { kind: 'question', topic: 'possibility',
      target: proposal.verb === 'move' ? undefined : proposal.target };
  }
  // Never substitute the carried fare for a different method the player specified.
  if (proposal.kind === 'action' && proposal.verb === 'insert') {
    const method = command.match(/\b(?:with|using|by)\s+(.+)/i)?.[1];
    const fare = before.objects.find(object => object.id === adventure.fare.item);
    if (method && fare && ![fare.name, ...fare.aliases].some(alias => mentions(method, alias)) &&
        !(before.focus === fare.id && /^(it|this|that)[.!]?$/i.test(method))) {
      proposal = { kind: 'unsupported' };
    }
  }
  const turn = resolve(adventure, state, proposal);
  if (!gm.narrate) return { state: turn.state, reply: turn.reply };

  const reply = await narrate(gm, {
    banter: adventure.banter,
    text: command, briefing: briefing(adventure, turn.state), consequence: turn.reply,
    action: proposal.kind === 'action' ? proposal.verb : proposal.kind,
    outcome: turn.outcome, facts: narrationFacts(adventure, turn.state),
    conversational: proposal.kind === 'unsupported' || (proposal.kind === 'question' && !proposal.target && proposal.topic !== 'inspect'),
  });
  return { state: turn.state, reply };
}
