import { actionLabel, briefing, changedReadings, narrationFacts, rememberExits, resolve, scene } from './core/game.ts';
import type { GameState, Resolution } from './core/game.ts';
import { afterMove, control, hint } from './core/controls.ts';
import { questNote } from './core/quest.ts';
import { standard, type Adventure } from './format/adventure.ts';
import { validateProposal } from './gm/contract.ts';
import type { Action, Briefing, GameMaster, Proposal, NarrationInput } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import { continuingMove, direction } from './core/shortcuts.ts';

export { briefing, initialState, scene } from './core/game.ts';
export type { GameState, Resolution } from './core/game.ts';

// Resolve a scripted proposal in isolation, without interpreting or narrating it.
export function resolveProposal(adventure: Adventure, state: GameState, value: unknown): Resolution {
  const request = validateProposal(adventure, value);
  if (state.lost) return resolve(adventure, state, { kind: 'unsupported' });
  if (request.kind === 'hint')
    return { ...hint(adventure, state), request, outcome: 'observed', observations: [], guidance: [], direct: true };
  const turn = execute(adventure, state, request);
  turn.state = rememberExits(adventure, turn.state);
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

type Turn = Resolution & {
  invitation: string;
  steps?: NarrationInput['steps'];
  unattempted?: string[];
  meaningful: boolean;
  enteredDanger?: boolean;
};

// Only critical warnings need exact delivery. The GM tells the rest in context.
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

function enteredDanger(before: GameState, after: GameState) {
  return before.room !== after.room && after.encounter?.stage === 'listening';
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

function execute(a: Adventure, state: GameState, request: Exclude<Proposal, { kind: 'hint' }>): Turn {
  if (request.kind !== 'sequence') {
    const turn = resolve(a, state, request);
    return {
      ...turn,
      meaningful: progressed(state, turn),
      invitation: afterMove(a, state, turn),
      enteredDanger: enteredDanger(state, turn.state),
    };
  }
  const before = briefing(a, state);
  if (
    request.steps.some(
      ({ action, choice }) => (action && !offered(before, action)) || choice?.options.some((o) => !offered(before, o)),
    )
  )
    return uncertain(state, request);
  const steps: NonNullable<NarrationInput['steps']> = [];
  const replies: string[] = [];
  let firstNotice: GameState | undefined;
  let current = state,
    danger = false,
    meaningful = false,
    invitation = '';
  let last: Resolution = uncertain(state, request);
  for (const [i, { action, choice }] of request.steps.entries()) {
    if (choice) {
      last = resolve(a, current, choice);
      current = last.state;
      replies.push(last.reply);
      break;
    }
    if (!action) {
      last = uncertain(current, request);
      invitation = ' What would you like to do here?';
      break;
    }
    const move =
      action.verb === 'move' && current.room !== state.room
        ? continuingMove(action, before, briefing(a, current))
        : action;
    last = resolve(a, current, move);
    invitation = afterMove(a, current, last);
    meaningful ||= progressed(current, last);
    danger ||= enteredDanger(current, last.state);
    current = last.state;
    // Only the final room gets a full scene. Earlier travel remains an event.
    if (
      action.verb === 'move' &&
      last.outcome === 'succeeded' &&
      !current.won &&
      !last.interrupted &&
      request.steps[i + 1]?.action
    ) {
      const arrival = `You reach the ${scene(a, current).location.toLowerCase()}.`;
      last.reply = [arrival, ...(last.notices ?? [])].join(' ');
      last.observations = [`Arrival at ${scene(a, current).location}.`];
    }
    if (last.notices?.length) firstNotice ??= current;
    steps.push({
      action: action.verb,
      outcome: last.outcome,
      observations: last.observations,
      discovery: last.discovery,
      literal: last.literal,
      ...(last.notices && { notices: last.notices }),
    });
    replies.push(last.reply);
    if (current.won || current.lost) break;
    if (last.interrupted || (last.outcome !== 'succeeded' && last.outcome !== 'observed')) break;
  }
  const remaining = request.steps.slice(steps.length);
  if (firstNotice) replies.push(...changedReadings(a, firstNotice, current));
  if (
    remaining[0]?.action?.verb === 'move' &&
    current.room === state.room &&
    !current.won &&
    !current.lost &&
    last.outcome !== 'clarify'
  )
    replies.push(`You're still at the ${scene(a, current).location.toLowerCase()}.`);
  return {
    ...last,
    request,
    steps,
    enteredDanger: danger,
    ...(remaining.length && { unattempted: remaining.map((step) => step.text) }),
    notices: undefined,
    meaningful,
    invitation,
    observations: [],
    discovery: undefined,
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
  const back =
    ['retreat', 'back'].includes(selection) && !command.includes('?') && before.routes.find((r) => r.wayBack);
  const local = choice ?? (back ? { kind: 'action', verb: 'move', target: back.id } : direction(command, before));
  const proposal = validateProposal(adventure, local ?? (await gm.interpret({ text: command, briefing: before })));
  if (proposal.kind === 'hint') return hint(adventure, state);
  const turn = execute(adventure, state, proposal);
  turn.state = rememberExits(adventure, turn.state);
  if (turn.state.quest && (turn.state.quest !== state.quest || turn.state.won))
    turn.invitation += ' ' + questNote(adventure, turn.state);
  const { steps, meaningful } = turn;
  const after = briefing(adventure, turn.state);
  const facts = narrationFacts(before, after);
  const action = proposal.kind === 'action' ? proposal.verb : proposal.kind;
  const changed = [...facts.changed];
  changed.push(...(turn.warnings ?? []));
  changed.push(...(turn.notices ?? []));
  if (meaningful) changed.push(...turn.observations);
  if (turn.state.clues.length > state.clues.length) {
    const evidence = turn.discovery?.observation ?? turn.literal;
    if (evidence) changed.push(evidence);
  }
  if (steps)
    for (const step of steps) {
      changed.push(...(step.notices ?? []));
      if (step.outcome === 'succeeded') changed.push(...step.observations);
      if (step.discovery) changed.push(step.discovery.observation);
      if (step.literal) changed.push(step.literal);
    }
  const last = steps?.at(-1);
  const awaiting = last?.outcome === 'clarify' && !turn.state.pending.length ? last.action : undefined;
  const event = {
    action,
    outcome: turn.outcome,
    changed: [...new Set(changed)],
    meaningful,
    ...(awaiting && { awaiting }),
    ...(turn.enteredDanger && { enteredDanger: true }),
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
    notices: turn.notices,
    unattempted: turn.unattempted,
    request: turn.request,
    steps,
    observations: turn.observations,
    discovery: turn.discovery,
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
