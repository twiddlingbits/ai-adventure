import {
  compatibleTarget,
  matchesChoice,
  briefing,
  changedReadings,
  narrationFacts,
  rememberExits,
  resolve,
  scene,
} from './core/game.ts';
import type { GameState, Resolution } from './core/game.ts';
import { afterMove, control, hint } from './core/controls.ts';
import { questNote } from './core/quest.ts';
import { standard, type Adventure } from './format/adventure.ts';
import { maxActions, validateProposal } from './gm/contract.ts';
import type { Action, Briefing, GameMaster, Proposal, NarrationInput, Evidence } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import { continuingMove, direction } from './core/shortcuts.ts';

export { maxActions };
export { briefing, initialState, scene } from './core/game.ts';
export type { GameState, Resolution } from './core/game.ts';

// Resolve a scripted proposal in isolation, without interpreting or narrating it.
export function resolveProposal(adventure: Adventure, state: GameState, value: unknown, text = ''): Resolution {
  const request = validateProposal(adventure, value);
  if (state.lost) return resolve(adventure, state, { kind: 'unsupported' });
  if (request.kind === 'hint')
    return {
      ...hint(adventure, state),
      request,
      outcome: 'observed',
      observations: [],
      guidance: [],
      direct: true,
    };
  const turn = execute(adventure, state, request, text);
  turn.state = rememberExits(adventure, turn.state);
  turn.reply = report(turn, turn.reply);
  return turn;
}
export type { Adventure } from './format/adventure.ts';
export { standard as standardVerbs } from './format/adventure.ts';
export type {
  Action,
  Briefing,
  Conversation,
  Evidence,
  GameMaster,
  InterpretationInput,
  NarrationInput,
  Proposal,
  Scene,
} from './gm/contract.ts';
export { scriptedGM } from './gm/scripted.ts';

type Turn = Resolution & {
  invitation: string;
  drops?: { item: string; location: string }[];
  steps?: NarrationInput['steps'];
  unattempted?: string[];
  meaningful: boolean;
  enteredDanger?: boolean;
};

// Only critical warnings need exact delivery. The GM tells the rest in context.
function report(turn: Turn, line: string) {
  const { warnings = [], invitation } = turn;
  for (const warning of warnings) {
    // Moving a warning to the end must leave every authored quotation intact.
    const without = line.replaceAll(warning, '');
    if ((turn.steps ?? [turn]).every(({ literal }) => !literal || without.includes(literal))) line = without;
  }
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
  return before.location !== after.location && after.encounter?.stage === 'listening';
}

// A fixed proposal uses the opening vocabulary. A conversation refreshes it.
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
  'Which action would you like to try first? Give the steps in order, with controls on their own.';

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

function stoppingPoint(turn: Turn, count: number): Evidence['stop'] {
  if (turn.outcome === 'clarify' || turn.outcome === 'cancelled') return 'control';
  if (turn.state.lost) return 'loss';
  if (turn.state.won) return 'finished';
  if (turn.interrupted) return 'interrupted';
  if (turn.outcome !== 'succeeded' && turn.outcome !== 'observed') return 'blocked';
  if (count === maxActions) return 'limit';
}

// A move is one recovery boundary. Both callers accumulate the same public
// evidence and fallback, even if the last step failed or raised a question.
function combine(a: Adventure, turns: Turn[], last = turns.at(-1)!): Turn {
  const firstNotice = turns.find((t) => t.notices?.length);
  const replies = turns.map((t) => t.reply);
  if (firstNotice) replies.push(...changedReadings(a, firstNotice.state, last.state));
  return {
    ...last,
    steps: turns.map((t) => ({
      action: t.request.kind === 'action' ? t.request.verb : t.request.kind,
      outcome: t.outcome,
      observations: t.observations,
      discovery: t.discovery,
      literal: t.literal,
      ...(t.notices && { notices: t.notices }),
    })),
    drops: turns.flatMap((t) => t.drops ?? []),
    meaningful: turns.some((t) => t.meaningful),
    enteredDanger: turns.some((t) => t.enteredDanger),
    observations: [],
    discovery: undefined,
    literal: undefined,
    notices: undefined,
    reply: replies.join(' '),
  };
}

function execute(a: Adventure, state: GameState, request: Exclude<Proposal, { kind: 'hint' }>, text: string): Turn {
  if (request.kind !== 'sequence') {
    const turn = resolve(a, state, request, text);
    return {
      ...turn,
      ...(request.kind === 'action' && request.verb === 'drop' && turn.outcome === 'succeeded' && {
        drops: [{ item: a.objects.find((o) => o.id === request.target)!.name, location: a.locations.find((r) => r.id === state.location)!.name }],
      }),
      meaningful: progressed(state, turn),
      invitation: afterMove(a, state, turn),
      enteredDanger: enteredDanger(state, turn.state),
    };
  }
  const before = briefing(a, state);
  if (
    request.steps.some(
      ({ action, choice }) =>
        (action && !offered(before, action)) || choice?.options.some((o) => !offered(before, o)),
    )
  )
    return uncertain(state, request);
  const turns: Turn[] = [];
  let current = state;
  let last = uncertain(state, request);
  for (const [i, { action, choice }] of request.steps.entries()) {
    if (choice) {
      last = { ...resolve(a, current, choice), meaningful: false, invitation: '' };
      break;
    }
    if (!action) {
      last = uncertain(current, request);
      last.invitation = ' What would you like to do here?';
      break;
    }
    const move =
      action.verb === 'move' && current.location !== state.location
        ? continuingMove(action, before, briefing(a, current))
        : action;
    last = execute(a, current, move, text);
    current = last.state;
    // Only the final location gets a full scene. Earlier travel remains an event.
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
    turns.push(last);
    if (stoppingPoint(last, turns.length)) break;
  }
  const remaining = request.steps.slice(turns.length);
  const combined = combine(a, turns, last);
  combined.request = request;
  if (remaining.length) combined.unattempted = remaining.map((step) => step.text);
  if (last !== turns.at(-1) && remaining[0]?.choice) combined.reply = [combined.reply, last.reply].filter(Boolean).join(' ');
  if (remaining[0]?.action?.verb === 'move' && current.location === state.location &&
      !current.won && !current.lost && last.outcome !== 'clarify')
    combined.reply += ` You're still at the ${scene(a, current).location.toLowerCase()}.`;
  return combined;
}

function invalid(): never {
  throw Object.assign(new Error('Invalid operation for this scene.'), { name: 'InvalidProposal' });
}

// A draft lives for exactly one instruction. Only play() can return the
// resulting state to the caller. Reads never go through afterMove().
async function converse(
  a: Adventure,
  start: GameState,
  text: string,
  ask: NonNullable<GameMaster['converse']>,
): Promise<{ turn: Turn; line?: string } | { state: GameState; reply: string }> {
  let state = start;
  let current = briefing(a, start);
  const turns: Turn[] = [];
  const reads = new Set<string>();
  let stop: Evidence['stop'];
  let help: ReturnType<typeof hint> | undefined;
  let overrun = false;
  const remaining = () => ({ actions: stop ? 0 : maxActions - turns.length, reads: 2 - reads.size });

  function perform(value: unknown): Evidence {
    if (stop) {
      overrun = stop === 'limit';
      invalid();
    }
    if (value && typeof value === 'object' && 'kind' in value && value.kind === 'inspect') {
      const { subject, target } = value as Record<string, unknown>;
      if (
        Object.keys(value).some((k) => !['kind', 'subject', 'target'].includes(k)) ||
        (subject !== 'scene' && subject !== 'inventory') ||
        (target !== undefined && typeof target !== 'string')
      )
        invalid();
      const items = current.objects.filter((o) => (subject === 'scene' || o.held) && (!target || o.id === target));
      if (target !== undefined && (!target || !items.length)) invalid();
      const key = JSON.stringify([turns.length, subject, target]);
      if (reads.size >= 2 || reads.has(key)) invalid();
      reads.add(key);
      return { briefing: current, remaining: remaining(), read: { scope: subject, complete: !target, items } };
    }
    const request = validateProposal(a, value);
    if (request.kind === 'hint' && !turns.length) {
      help = hint(a, state);
      stop = 'control';
      return { briefing: current, remaining: remaining(), stop };
    }
    if (request.kind !== 'action' && request.kind !== 'clarify' && request.kind !== 'cancel') invalid();
    if (request.kind === 'cancel' && (turns.length || !state.pending.length)) invalid();
    const options = request.kind === 'clarify' ? request.options : request.kind === 'action' ? [request] : [];
    if (options.some((action) => !offered(current, action))) invalid();
    if (request.kind === 'clarify' && options.some((action) => !compatibleTarget(a, action))) invalid();
    // Separate enums allow a visible object to be paired with the wrong verb.
    // Stop without running that verb's guards, charging time or revealing its real target.
    const turn: Turn =
      request.kind === 'action' && !compatibleTarget(a, request)
        ? {
            state,
            request: { kind: 'unsupported' },
            outcome: 'no_action',
            observations: ['That action does not apply to the chosen target. Nothing changed in this step.'],
            guidance: [],
            direct: false,
            meaningful: false,
            invitation: '',
            reply: "You can't do that with it.",
          }
        : execute(a, state, request, text);
    if (request.kind === 'action' && request.verb === 'move' && !current.routes.length &&
        turn.outcome === 'blocked' && !current.dark)
      turn.reply += ' ' + current.scene.description;
    state = turn.state = rememberExits(a, turn.state);
    turns.push(turn);
    const before = current;
    current = briefing(a, state);
    const { outcome, observations, discovery, literal, notices, warnings } = turn;
    stop = stoppingPoint(turn, turns.length);
    return {
      briefing: current,
      remaining: remaining(),
      stop,
      result: {
        outcome,
        observations,
        discovery,
        literal,
        notices,
        warnings,
        facts: narrationFacts(before, current),
      },
    };
  }

  let line: string | undefined;
  try {
    line = await ask({ text, briefing: current }, perform);
  } catch (error) {
    // A transport failure cannot roll back an accepted ruling or rerun a tool.
    if (!turns.length && !help) throw error;
    if (!stop && turns.length) turns.at(-1)!.reply += ' The Game Master was interrupted. Only the actions shown took effect.';
  }
  if (help) return help;
  if (!turns.length) {
    if (typeof line !== 'string' || !line.trim() || line.length > 900 || /[\r\n]/.test(line)) invalid();
    return { state: start, reply: line.trim() };
  }
  const turn = turns.length === 1 ? turns[0] : combine(a, turns);
  if (overrun) turn.reply += ' The move stops here. What do you do next?';
  return { turn, line };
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
    drops?: Turn['drops'];
    awaiting?: string;
    answeredChoice?: boolean;
    enteredDanger?: boolean;
  };
}> {
  const command = text.trim();
  if (state.lost) return { state, reply: state.lossText ?? adventure.encounter!.loss };
  if (state.won) return { state, reply: 'Your journey is complete. Choose Play again to begin a new run.' };
  const info = control(adventure, state, command);
  if (info) return info;

  const selection = command.toLowerCase().replace(/[.!]+$/, '');
  const ordinal = ['first', 'second', 'third'].indexOf(selection);
  const selected = /^\d$/.test(selection) ? state.pending[Number(selection) - 1] : state.pending[ordinal];
  const choices = state.pending.filter((option) => matchesChoice(adventure, state, option, selection));
  const before = briefing(adventure, state);
  const choice = selected ?? (choices.length === 1 ? choices[0] : undefined);
  if (choice && (!offered(before, choice) || !compatibleTarget(adventure, choice)))
    return { state: { ...state, pending: [] }, reply: 'Those choices have changed. What do you want to do now?' };
  const back =
    ['retreat', 'back'].includes(selection) && !command.includes('?') && before.routes.find((r) => r.wayBack);
  const bearing = direction(command, before);
  const local =
    state.pending.length && selection === 'cancel'
      ? { kind: 'cancel' }
      : (choice ?? (back ? { kind: 'action', verb: 'move', target: back.id } : bearing));
  let turn: Turn;
  if (!local && gm.converse) {
    const result = await converse(adventure, state, command, gm.converse);
    if (!('turn' in result)) return result;
    turn = result.turn;
    // The model already supplied its prose. Use the same literal, fallback
    // and warning checks as the proposed-action path, without another call.
    gm = { ...gm, presentation: 'world', narrate: async () => ({ outcome: turn.outcome, line: result.line }) };
  } else {
    if (!local && !gm.interpret) invalid();
    const request = validateProposal(
      adventure,
      local ?? (await gm.interpret!({ text: command, briefing: before })),
    );
    if (request.kind === 'hint') return hint(adventure, state);
    turn = execute(adventure, state, request, command);
  }
  const proposal = turn.request;
  turn.state = rememberExits(adventure, turn.state);
  if (turn.state.quest && (turn.state.quest !== state.quest || turn.state.won))
    turn.invitation += ' ' + questNote(adventure, turn.state);
  const { steps, meaningful } = turn;
  const after = briefing(adventure, turn.state);
  const facts = narrationFacts(before, after);
  const action = steps ? 'sequence' : proposal.kind === 'action' ? proposal.verb : proposal.kind;
  const changed = [...facts.changed];
  changed.push(...(turn.warnings ?? []));
  changed.push(...(turn.notices ?? []));
  if (meaningful) changed.push(...turn.observations);
  if (turn.state.clues.length > state.clues.length) {
    if (turn.discovery) changed.push(turn.discovery.observation);
    if (turn.literal) changed.push(turn.literal);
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
    ...(turn.drops?.length && { drops: turn.drops }),
    meaningful,
    ...(state.pending.length &&
    proposal.kind === 'action' &&
    state.pending.some(
      (option) =>
        option.verb === proposal.verb &&
        option.target === proposal.target &&
        option.item === proposal.item &&
        option.count === proposal.count &&
        option.method === proposal.method &&
        option.destination === proposal.destination &&
        JSON.stringify(option.beats) === JSON.stringify(proposal.beats),
    )
      ? { answeredChoice: true }
      : {}),
    ...(awaiting && { awaiting }),
    ...(turn.enteredDanger && { enteredDanger: true }),
  };
  const baseline = (gm.presentation ?? 'baseline') === 'baseline';
  if (
    !gm.narrate ||
    // A bare compass shortcut already has the complete authored scene and notices.
    (gm.converse && bearing && local === bearing && !turn.state.won) ||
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
  // A declined use on its own is conversational. Keep any pending choice
  // tied to its original undo point, just like a direct answer without a call.
  if (!steps && proposal.kind === 'unsupported' && gm.converse) return { state, reply: report(turn, reply) };
  return { state: turn.state, reply: report(turn, reply), event };
}
