import { actionLabel, briefing, narrationFacts, resolve, scene } from './core/game.ts';
import type { GameState } from './core/game.ts';
import type { Adventure } from './format/adventure.ts';
import { validateProposal } from './gm/contract.ts';
import type { Action, Briefing, GameMaster, Proposal } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import { clarifyUse, clauses, normalized, placement, requestedCount, transferIntent } from './gm/scripted.ts';

export { briefing, initialState, scene } from './core/game.ts';
export type { GameState, Resolution } from './core/game.ts';

// Resolve a scripted proposal in isolation, without interpreting or narrating it.
export function resolveProposal(adventure: Adventure, state: GameState, value: unknown) {
  return resolve(adventure, state, validateProposal(adventure, value));
}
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

// Apply these checks before saving choices as well as before executing a move.
function checkIntent(adventure: Adventure, before: Briefing, proposal: Action, words: string): Action {
  const { verb, item } = proposal;
  const excluded = /\b(instead of|rather than|except|not|without)\b/.test(words);
  if (verb === 'drop') {
    if (excluded) return { ...proposal, description: words.slice(0, 80) };
    const intent = transferIntent(words, proposal.target, before);
    return intent.destination !== 'here' ? { ...proposal, ...intent } : { ...intent, ...proposal };
  }
  const interaction = adventure.interactions.find((i) => i.id === verb);
  if (!interaction) return proposal;
  const { effect, target } = interaction;
  if (effect.type === 'switch' && effect.sequence) {
    // A bare reference to a prior pattern or a claim is not a performance.
    if (
      excluded ||
      interaction.aliases.includes(words) ||
      /^(?:solve|tell|guess|know|already|tapped|sang|rang|did|would|could|can|should)\b/.test(words)
    )
      return { ...proposal, beats: undefined };
    return proposal;
  }
  if (effect.type === 'advance') {
    const count = requestedCount(words, proposal.count === undefined);
    if (count === undefined) return proposal;
    return Number.isSafeInteger(count) && count > 0
      ? { ...proposal, count }
      : { ...proposal, description: words.slice(0, 80) };
  }
  if (effect.type !== 'store' || effect.implicit.includes(words)) return proposal;

  const offered = item ?? effect.item;
  const method = words.match(/\b(?:with|using|by)\s+(.+)$/)?.[1] ?? words;
  const tail = placement(method, offered, before, before.focus === offered);
  const receptacle = before.objects.find((o) => o.id === target);
  const destination = tail?.match(/^(?:in|into|inside|through|to) (?:the )?(.+)$/)?.[1];
  const explicit =
    receptacle && [receptacle.name, ...receptacle.aliases].some((name) => name.toLowerCase() === destination);
  const alternate = excluded || /\b(throw|toss|hurl|fling|send|drop|down)\b/.test(words);
  if (!alternate && (explicit || (tail === '' && !/^(put|place|set)\b/.test(words)))) return proposal;
  return { ...proposal, description: (tail || method).slice(0, 80) };
}

export async function play(
  adventure: Adventure,
  state: GameState,
  text: string,
  gm: GameMaster,
): Promise<{ state: GameState; reply: string; event?: { action: string; outcome: string; changed: string[] } }> {
  const command = text.trim();
  if (state.won) return { state, reply: 'Your journey is complete. Choose Play again to begin a new run.' };
  switch (command.toUpperCase()) {
    case 'HELP':
      return {
        state,
        reply: `${adventure.title} · Classic mode follows the adventure’s rules. Try one action in your own words. For example, type LOOK, ask what you can see, or say which way you want to go. INVENTORY (or INV or I) shows what you carry. UNDO reverses your last action. RESTORE returns to a safe point. RESTART offers a new run.`,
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
    (option) => actionLabel(adventure, state, option).toLowerCase() === selection || option.verb === selection,
  );
  const before = briefing(adventure, state);
  const choice = selected ?? (choices.length === 1 ? choices[0] : undefined);
  const local = choice ?? clarifyUse(command, before);
  const interpreted = local ?? (await gm.interpret({ text: command, briefing: before }));
  let proposal: Proposal = validateProposal(adventure, interpreted);
  // A legal move is still the wrong move when the player only asked about it.
  // Preserve observation requests, including "What does the inscription say?"
  const speech = /^(?:i\s+)?(?:say|said|shout|yell|whisper|quote|tell)\b|^["“‘']/i.test(command);
  const question = /\?$|^(?:if|what if|suppose|could i|would i|can i|should i|is it possible)\b/i.test(command);
  const proposedVerb = proposal.kind === 'action' ? proposal.verb : undefined;
  const call = before.actions.some(
    (a) => a.id === proposedVerb && a.target && a.aliases.includes(normalized(command).split(' ')[0]),
  );
  // An offered vocal action can have spoken content. Only the outer verb
  // counts, so shouting “open the door” can never open the door.
  if (speech && !call) proposal = { kind: 'quote' };
  else if (/^i(?:['’]m| am| have| already| was| sat| stood)\b/i.test(command)) proposal = { kind: 'unsupported' };
  else if (/^where am i\b/i.test(command)) proposal = { kind: 'question', topic: 'location' };
  else if (proposal.kind === 'action' && question && !['look', 'examine'].includes(proposal.verb)) {
    proposal = {
      kind: 'question',
      topic: 'possibility',
      target: proposal.verb === 'move' ? undefined : proposal.target,
    };
  }
  // Showing that writing exists and reading it are different requests.
  if (
    /\b(visible|can i see|is there|do i see)\b/i.test(command) &&
    !/\b(read|say|written)\b/i.test(command) &&
    ((proposal.kind === 'action' && proposal.verb === 'examine') || proposal.kind === 'question')
  ) {
    proposal = { kind: 'question', topic: 'visibility', target: proposal.target };
  }
  if (!local && proposal.kind === 'action') {
    proposal = checkIntent(adventure, before, proposal, normalized(command));
  } else if (!local && proposal.kind === 'clarify') {
    const words = normalized(command);
    const parts = clauses(words);
    const { options } = proposal;
    proposal = {
      kind: 'clarify',
      options: options.map((option, i) =>
        checkIntent(adventure, before, option, parts.length === options.length ? normalized(parts[i]) : words),
      ),
    };
  }
  const turn = resolve(adventure, state, proposal);
  const after = briefing(adventure, turn.state);
  const facts = narrationFacts(before, after);
  const action = proposal.kind === 'action' ? proposal.verb : proposal.kind;
  const changed = [...facts.changed];
  if (
    turn.outcome === 'succeeded' ||
    (turn.outcome === 'observed' &&
      (turn.state.clues.length > state.clues.length || turn.state.cues.length > state.cues.length))
  )
    changed.push(...turn.observations);
  if (turn.state.clues.length > state.clues.length && turn.literal) changed.push(turn.literal);
  const event = { action, outcome: turn.outcome, changed };
  const baseline = (gm.presentation ?? 'baseline') === 'baseline';
  if (!gm.narrate || (baseline && turn.direct) || turn.outcome === 'clarify' || turn.outcome === 'cancelled')
    return { state: turn.state, reply: turn.reply, event };

  const reply = await narrate(gm, {
    request: turn.request,
    observations: turn.observations,
    literal: turn.literal,
    guidance: turn.guidance,
    direct: turn.direct,
    banter: adventure.banter,
    text: command,
    briefing: after,
    consequence: turn.reply,
    action,
    outcome: turn.outcome,
    facts,
    conversational:
      proposal.kind === 'unsupported' ||
      proposal.kind === 'quote' ||
      (proposal.kind === 'question' && turn.outcome === 'no_action'),
  });
  return { state: turn.state, reply, event };
}
