import { actionLabel, briefing, narrationFacts, resolve, scene } from './core/game.ts';
import type { GameState, Resolution } from './core/game.ts';
import { afterMove, control, hint } from './core/controls.ts';
import { questNote } from './core/quest.ts';
import { standard, type Adventure } from './format/adventure.ts';
import { validateProposal } from './gm/contract.ts';
import type { Action, Briefing, GameMaster, Proposal, NarrationInput } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import {
  clarifyUse,
  clauses,
  direction,
  directions,
  incomplete,
  instructions,
  namedObjects,
  normalized,
  placement,
  referred,
  requestedCount,
  retreat,
  transferIntent,
} from './gm/scripted.ts';

export { briefing, initialState, scene } from './core/game.ts';
export type { GameState, Resolution } from './core/game.ts';

// Resolve a scripted proposal in isolation, without interpreting or narrating it.
export function resolveProposal(adventure: Adventure, state: GameState, value: unknown): Resolution {
  const request = validateProposal(adventure, value);
  if (state.lost) return resolve(adventure, state, { kind: 'unsupported' });
  if (request.kind === 'hint')
    return { ...hint(adventure, state), request, outcome: 'observed', observations: [], guidance: [], direct: true };
  const turn = execute(
    adventure,
    state,
    request,
    request.kind === 'sequence' ? request.steps.map((s) => s.text).join(' and ') : '',
  );
  turn.reply = report(turn, turn.reply);
  return turn;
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
  const reference = referred(before);
  const interaction = adventure.interactions.find((i) => i.id === verb);
  if (
    reference &&
    /\b(it|that|this)$/.test(words) &&
    (['take', 'examine', 'drop'].includes(verb) ||
      (interaction?.effect.type === 'switch' && !interaction.effect.sequence))
  )
    proposal = { ...proposal, target: reference.id };
  const excluded = /\b(instead of|rather than|except|not|without)\b/.test(words);
  if (verb === 'drop') {
    if (excluded) return { ...proposal, description: words.slice(0, 80) };
    const intent = transferIntent(words, proposal.target, before);
    return intent.destination !== 'here' ? { ...proposal, ...intent } : { ...intent, ...proposal };
  }
  if (!interaction) return proposal;
  const { effect, target } = interaction;
  if (effect.type === 'divert' || (effect.type === 'switch' && !effect.sequence)) {
    if (interaction.aliases.includes(words)) return proposal;
    const held = interaction.requires.flatMap(({ if: c }) =>
      'held' in c && !c.not && c.held !== target ? [c.held] : [],
    );
    const unsupported = { ...proposal, description: words.slice(0, 80) };
    if (effect.type === 'divert') {
      const named = namedObjects(words, before).map((o) => o.id);
      if (excluded || !named.includes(target) || held.some((id) => !named.includes(id))) return unsupported;
      if (!held.length && /\b(throw|toss|hurl|fling|drop)\b/.test(words)) return unsupported;
    } else if (held.length) {
      // A default tool is fine unless the player explicitly chose a different method.
      const method =
        words.match(/\b(?:with|using|by|in|inside|into|under|around)\s+(.+)$/)?.[1] ??
        words.match(/^use (.+?) to /)?.[1];
      if (excluded || (method && !namedObjects(method, before).some((o) => held.includes(o.id)))) return unsupported;
    }
    return proposal;
  }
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
  const tail = placement(method, offered, before, reference?.id === offered);
  const receptacle = before.objects.find((o) => o.id === target);
  const destination = tail?.match(/^(?:in|into|inside|through|to) (?:the )?(.+)$/)?.[1];
  const explicit =
    receptacle && [receptacle.name, ...receptacle.aliases].some((name) => name.toLowerCase() === destination);
  const alternate = excluded || /\b(throw|toss|hurl|fling|send|drop|down)\b/.test(words);
  if (!alternate && (explicit || (tail === '' && !/^(put|place|set)\b/.test(words)))) return proposal;
  return { ...proposal, description: (tail || method).slice(0, 80) };
}

type Turn = Resolution & { invitation: string; steps?: NarrationInput['steps']; meaningful: boolean };

// Warnings stay outside generated prose and precede any unplayed steps.
function report(turn: Turn, line: string) {
  const { warnings = [], invitation } = turn;
  for (const warning of warnings) line = line.replaceAll(warning, '');
  return [line.trim(), ...warnings].filter(Boolean).join(' ') + invitation;
}

function progressed(before: GameState, turn: Resolution) {
  return (
    turn.outcome === 'succeeded' ||
    turn.state.encounter !== before.encounter ||
    turn.state.lost !== before.lost ||
    turn.state.supplies !== before.supplies ||
    turn.state.clues.length > before.clues.length ||
    turn.state.cues.length > before.cues.length
  );
}

// Check against the original public vocabulary before resolving even the first
// step. A destination the player has yet to see needs another instruction.
function offered(b: Briefing, action: Action) {
  const known = (id: string) => b.objects.some((o) => o.id === id);
  const { verb, target, item, destination } = action;
  return (
    (standard.some((v) => v === verb) || b.actions.some((a) => a.id === verb)) &&
    (!target || (verb === 'move' ? b.routes.some((r) => r.id === target) : known(target))) &&
    (!item || known(item)) &&
    (!destination || ['here', 'unknown'].includes(destination) || known(destination))
  );
}

function scope(text: string, before: Briefing, action?: Action) {
  const words = normalized(text);
  const speech = /^(say|said|shout|yell|whisper|quote|tell)\b|^["“‘']/i.test(words);
  const call = before.actions.some((a) => a.id === action?.verb && a.target && a.aliases.includes(words.split(' ')[0]));
  const question = /\?[.!?]*$|^(?:if|what if|suppose|(?:did|do|could|would|can|should|may) i|is it possible)\b/i.test(
    text,
  );
  const claim = /^i(?:['’]m| am| have| already| was| sat| stood)\b/i.test(text);
  return { quote: speech && !call, question, claim };
}

const askOrder =
  'Which action would you like to try first? Give up to three actions in order, with controls on their own.';

function uncertain(state: GameState, request: Proposal): Turn {
  return {
    state,
    request,
    outcome: 'clarify',
    observations: [],
    guidance: [],
    direct: true,
    meaningful: false,
    invitation: '',
    reply: askOrder,
  };
}

function execute(a: Adventure, state: GameState, request: Exclude<Proposal, { kind: 'hint' }>, command: string): Turn {
  if (request.kind !== 'sequence') {
    const turn = resolve(a, state, request);
    return { ...turn, meaningful: progressed(state, turn), invitation: afterMove(a, state, turn) };
  }
  const before = briefing(a, state);
  const parts = instructions(command, before);
  if (
    parts.length !== request.steps.length ||
    /[?"“”‘]|(?:^|\s)'|n['’]t\b|\b(or|if|without|instead of|rather than|except|not|never)\b/i.test(command) ||
    request.steps.some(({ text, action }, i) => {
      const words = normalized(text);
      const excerpt = parts[i];
      const { quote, question, claim } = scope(text, before, action);
      return (
        (excerpt !== text && !(i === parts.length - 1 && excerpt.replace(/[.!]+$/, '') === text)) ||
        quote ||
        question ||
        claim ||
        !!control(a, state, text) ||
        /^(undo|restore|cancel)\b/.test(words) ||
        (action && !offered(before, action))
      );
    })
  )
    return uncertain(state, request);
  const steps: NonNullable<NarrationInput['steps']> = [];
  const replies: string[] = [];
  let current = state,
    meaningful = false,
    invitation = '';
  let last: Resolution = uncertain(state, request);
  for (const [i, { text, action }] of request.steps.entries()) {
    if (!action) {
      replies.push(`I haven't tried “${text}”. What would you like to do next?`);
      return { ...uncertain(current, request), meaningful, steps, reply: replies.join(' ') };
    }
    const now = briefing(a, current);
    const bearing = direction(text, before);
    const proposal = bearing
      ? (direction(text, now) ?? { kind: 'action' as const, verb: 'move' })
      : (retreat(normalized(text), now) ?? clarifyUse(text, now) ?? checkIntent(a, now, action, normalized(text)));
    last = resolve(a, current, proposal);
    invitation = afterMove(a, current, last);
    meaningful ||= progressed(current, last);
    current = last.state;
    // Only the final room gets a full scene. Earlier travel remains an event.
    if (
      action.verb === 'move' &&
      last.outcome === 'succeeded' &&
      !current.won &&
      !last.interrupted &&
      request.steps[i + 1]?.action
    ) {
      last.reply = `You reach the ${scene(a, current).location.toLowerCase()}.`;
      last.observations = [last.reply];
    }
    steps.push({ action: action.verb, outcome: last.outcome, observations: last.observations, literal: last.literal });
    replies.push(last.reply);
    if (current.won || current.lost) break;
    if (last.interrupted || (last.outcome !== 'succeeded' && last.outcome !== 'observed')) {
      const remaining = request.steps.slice(i + 1).map((step) => `“${step.text}”`);
      if (remaining.length) invitation = ` I haven't tried ${remaining.join(' or ')}.` + invitation;
      break;
    }
  }
  return {
    ...last,
    request,
    steps,
    meaningful,
    invitation,
    observations: [],
    literal: undefined,
    reply: replies.join(' '),
  };
}

export async function play(
  adventure: Adventure,
  state: GameState,
  text: string,
  gm: GameMaster,
): Promise<{
  state: GameState;
  reply: string;
  event?: {
    action: string;
    outcome: string;
    changed: string[];
    meaningful: boolean;
    awaiting?: string;
    enteredDanger?: boolean;
  };
}> {
  const command = text.trim();
  if (state.lost) return { state, reply: adventure.encounter!.loss };
  if (state.won) return { state, reply: 'Your journey is complete. Choose Play again to begin a new run.' };
  const parts = clauses(command);
  if (
    parts.length > 1 &&
    !parts.some((part) => /^please[.!?]*$/i.test(part)) &&
    parts.some((part) => control(adventure, state, part) || /^(undo|restore|cancel)\b/i.test(part))
  )
    return { state, reply: askOrder };
  const info = control(adventure, state, command);
  if (info) return info;

  const selection = command.toLowerCase().replace(/[.!]+$/, '');
  const ordinal = ['first', 'second', 'third'].indexOf(selection);
  const selected = /^\d$/.test(selection) ? state.pending[Number(selection) - 1] : state.pending[ordinal];
  const choices = state.pending.filter(
    (option) => actionLabel(adventure, state, option).toLowerCase() === selection || option.verb === selection,
  );
  const before = briefing(adventure, state);
  const choice = selected ?? (choices.length === 1 ? choices[0] : undefined);
  const back = !command.includes('?') && retreat(normalized(command), before);
  const local = choice ?? (back || directions(command, before) || clarifyUse(command, before));
  const interpreted = local ?? (await gm.interpret({ text: command, briefing: before }));
  let proposal: Proposal = validateProposal(adventure, interpreted);
  // A legal move is still the wrong move when the player only asked about it.
  // Preserve observation requests, including "What does the inscription say?"
  const { quote, question, claim } = scope(command, before, proposal.kind === 'action' ? proposal : undefined);
  if (
    !local &&
    (proposal.kind === 'action' || proposal.kind === 'unsupported' || proposal.kind === 'hint') &&
    incomplete(command, before)
  )
    return { state, reply: askOrder };
  // An offered vocal action can have spoken content. Only the outer verb
  // counts, so shouting “open the door” can never open the door.
  if (proposal.kind === 'hint') {
    if (!quote || /^tell me\s+[a-z]/i.test(command)) return hint(adventure, state);
    proposal = { kind: 'quote' };
  }
  if (quote && proposal.kind !== 'sequence') proposal = { kind: 'quote' };
  else if (claim) proposal = { kind: 'unsupported' };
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
  const turn = execute(adventure, state, proposal, command);
  if (turn.state.quest && (turn.state.quest !== state.quest || turn.state.won))
    turn.invitation += ' ' + questNote(adventure, turn.state);
  const { steps, meaningful } = turn;
  const after = briefing(adventure, turn.state);
  const facts = narrationFacts(before, after);
  const action = proposal.kind === 'action' ? proposal.verb : proposal.kind;
  const changed = [...facts.changed];
  changed.push(...(turn.warnings ?? []));
  if (meaningful) changed.push(...turn.observations);
  if (turn.state.clues.length > state.clues.length && turn.literal) changed.push(turn.literal);
  if (steps)
    for (const step of steps) {
      if (step.outcome === 'succeeded') changed.push(...step.observations);
      if (step.literal) changed.push(step.literal);
    }
  const last = steps?.at(-1);
  const awaiting = last?.outcome === 'clarify' && !turn.state.pending.length ? last.action : undefined;
  // Arrival always pauses the order. Save the state from before the whole command.
  const enteredDanger = turn.state.room !== state.room && turn.state.encounter?.stage === 'listening';
  const event = {
    action,
    outcome: turn.outcome,
    changed: [...new Set(changed)],
    meaningful,
    ...(awaiting && { awaiting }),
    ...(enteredDanger && { enteredDanger }),
  };
  const baseline = (gm.presentation ?? 'baseline') === 'baseline';
  if (
    !gm.narrate ||
    turn.state.lost ||
    (baseline && turn.direct) ||
    turn.outcome === 'clarify' ||
    turn.outcome === 'cancelled'
  )
    return { state: turn.state, reply: report(turn, turn.reply), event };

  const reply = await narrate(gm, {
    warnings: turn.warnings,
    request: turn.request,
    steps,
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
  return { state: turn.state, reply: report(turn, reply), event };
}
