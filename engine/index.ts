import { actionLabel, briefing, narrationFacts, resolve, scene } from './core/game.ts';
import type { GameState } from './core/game.ts';
import type { Adventure } from './format/adventure.ts';
import { validateProposal } from './gm/contract.ts';
import type { GameMaster } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import { clarifyUse, mentions, normalized } from './gm/scripted.ts';

export { initialState, scene } from './core/game.ts';
export type { GameState } from './core/game.ts';
export type { Adventure } from './format/adventure.ts';
export { standard as standardVerbs } from './format/adventure.ts';
export type {
  Action,
  Briefing,
  GameMaster,
  InterpretationInput,
  NarrationInput,
  Proposal,
  Scene,
} from './gm/contract.ts';
export { scriptedGM } from './gm/scripted.ts';

export async function play(
  adventure: Adventure,
  state: GameState,
  text: string,
  gm: GameMaster,
): Promise<{ state: GameState; reply: string }> {
  const command = text.trim();
  if (state.won) return { state, reply: 'Your journey is complete. Choose Play again to begin a new run.' };
  switch (command.toUpperCase()) {
    case 'HELP':
      return {
        state,
        reply:
          'Classic mode follows the adventure’s rules. Try one action in your own words. For example, type LOOK, ask what you can see, or say which way you want to go. INVENTORY (or INV or I) shows what you carry. RESTART offers a new run.',
      };
    case 'I':
    case 'INV':
    case 'INVENTORY': {
      const inventory = scene(adventure, state).inventory;
      return {
        state,
        reply: inventory.length ? `You are carrying ${inventory.join(', ')}.` : 'You are carrying nothing.',
      };
    }
    case 'RESTART':
      return { state, reply: 'Choose Play again to start a new run.' };
  }

  const selection = command.toLowerCase().replace(/[.!]+$/, '');
  const ordinal = ['first', 'second', 'third'].indexOf(selection);
  const selected = /^\d$/.test(selection) ? state.pending[Number(selection) - 1] : state.pending[ordinal];
  const choices = state.pending.filter(
    (option) => actionLabel(adventure, option).toLowerCase() === selection || option.verb === selection,
  );
  const before = briefing(adventure, state);
  const choice = selected ?? (choices.length === 1 ? choices[0] : undefined);
  const interpreted =
    choice ?? clarifyUse(command, before) ?? (await gm.interpret({ text: command, briefing: before }));
  let proposal = validateProposal(adventure, interpreted);
  // A legal move is still the wrong move when the player only asked about it.
  // Preserve observation requests, including "What does the inscription say?"
  const speech = /^(?:i\s+)?(?:say|shout|yell|whisper|quote|tell)\b|^["“‘']/i.test(command);
  const question = /\?$|^(?:if|what if|suppose|could i|would i|can i|should i|is it possible)\b/i.test(command);
  if (proposal.kind === 'action' && (speech || (question && !['look', 'examine'].includes(proposal.verb)))) {
    proposal = speech
      ? { kind: 'unsupported' }
      : { kind: 'question', topic: 'possibility', target: proposal.verb === 'move' ? undefined : proposal.target };
  }
  // Showing that writing exists and reading it are different requests.
  if (
    /\b(visible|can i see|is there|do i see)\b/i.test(command) &&
    !/\b(read|say|written)\b/i.test(command) &&
    ((proposal.kind === 'action' && proposal.verb === 'examine') || proposal.kind === 'question')
  ) {
    proposal = { kind: 'question', topic: 'visibility', target: proposal.target };
  }
  // Only an authored shorthand or a confirmed choice may spend an unnamed item.
  // For explicit offers, match the named item and destination against the scene.
  if (!choice && proposal.kind === 'action') {
    const { verb, item } = proposal;
    // Dropping an item here is not a substitute for sending it elsewhere.
    const directed = /\b(?:throw|toss|hurl|fling|over|into|across|off|through|away|beyond)\b/i;
    const local = /\b(?:here|at my feet|on(?:to)? the (?:floor|ground))\s*[.!]?$/i;
    if (verb === 'drop' && directed.test(command) && !local.test(command)) {
      const id = proposal.target;
      const held = before.objects.find((o) => o.id === id && state.positions[o.id].kind === 'held');
      if (held) return { state, reply: `You can't send it there. You still have the ${held.name.toLowerCase()}.` };
    }
    const interaction = adventure.interactions.find((i) => i.id === verb);
    // Preserve an explicit repetition when the model identifies the right
    // action but omits its optional count. Never infer a puzzle threshold.
    if (interaction?.effect.type === 'advance' && proposal.count === undefined) {
      const repeat = normalized(command).match(/\b(once|twice|thrice)$/)?.[1];
      if (repeat) proposal = { ...proposal, count: ['once', 'twice', 'thrice'].indexOf(repeat) + 1 };
    }
    if (interaction?.effect.type === 'store') {
      const effect = interaction.effect;
      const words = normalized(command);
      const destination = words.match(/\b(?:into|inside|in|onto)\s+(.+)$/)?.[1];
      const method = words.match(/\b(?:with|using|by)\s+(.+)$/)?.[1] ?? words;
      const names = (id: string, phrase: string) =>
        before.objects.some((o) => o.id === id && [o.name, ...o.aliases].some((alias) => mentions(phrase, alias)));
      const offered = item ?? effect.item;
      const grounded = names(offered, method) || (before.focus === offered && /\b(it|this|that)\b/.test(method));
      if (
        !effect.implicit.includes(words) &&
        (!grounded ||
          /\b(instead of|rather than|except|not)\b/.test(words) ||
          (destination && !names(interaction.target, destination)))
      )
        proposal = { kind: 'unsupported' };
    }
  }
  const turn = resolve(adventure, state, proposal);
  // A focused status answer already stands alone. A second description adds latency
  // and can contradict the observation.
  const verbatim =
    proposal.kind === 'action' && adventure.interactions.some((a) => a.id === proposal.verb && a.verbatim);
  if (
    !gm.narrate ||
    verbatim ||
    (proposal.kind === 'question' &&
      turn.outcome === 'observed' &&
      proposal.topic !== 'inspect' &&
      before.objects.some((o) => o.id === proposal.target && o.status))
  )
    return { state: turn.state, reply: turn.reply };

  const after = briefing(adventure, turn.state);
  const reply = await narrate(gm, {
    banter: adventure.banter,
    text: command,
    briefing: after,
    consequence: turn.reply,
    action: proposal.kind === 'action' ? proposal.verb : proposal.kind,
    outcome: turn.outcome,
    facts: narrationFacts(before, after),
    conversational:
      proposal.kind === 'unsupported' ||
      (proposal.kind === 'question' && !proposal.target && proposal.topic !== 'inspect'),
  });
  return { state: turn.state, reply };
}
