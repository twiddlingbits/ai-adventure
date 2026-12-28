import { place, room } from './core/locations.ts';
import {
  compatibleTarget,
  matchesChoice,
  briefing,
  changedReadings,
  finished,
  narrationFacts,
  rememberExits,
  resolve,
  prepareTurn,
  scene,
} from './core/game.ts';
import type { GameState, Resolution } from './core/game.ts';
import { afterMove, control, dismiss, hint, noHint, scoreInquiry } from './core/controls.ts';
import { standard, type Adventure } from './format/adventure.ts';
export { validInput, type Parameter } from './format/parameters.ts';
import { maxActions, objectArguments, offeredInteraction, parameterKey, validateProposal } from './gm/contract.ts';
import type { Action, Briefing, GameMaster, Proposal, NarrationInput, Evidence } from './gm/contract.ts';
import { narrate } from './gm/narration.ts';
import { direction } from './core/shortcuts.ts';

export { finished, maxActions, offeredInteraction };
export { briefing, initialState, scene } from './core/game.ts';
export type { GameState, Resolution } from './core/game.ts';

// Resolve a scripted proposal in isolation, without interpreting or narrating it.
export function resolveProposal(adventure: Adventure, state: GameState, value: unknown, text = ''): Resolution {
  const request = validateProposal(adventure, value);
  if (finished(state)) return resolve(adventure, state, { kind: 'unsupported' });
  if (request.kind === 'hint' || request.kind === 'score')
    return {
      state, reply: request.kind === 'score' ? scoreInquiry(adventure, state).reply : noHint,
      request,
      outcome: 'observed',
      observations: [],
      guidance: [],
      direct: true,
    };
  const turn = execute(adventure, state, request, text);
  finishOrder(adventure, [turn]);
  turn.state = rememberExits(adventure, turn.state);
  turn.reply = report(adventure, state, turn, turn.reply);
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

type Turn = Resolution & {
  invitation: string;
  drops?: { item: string; location: string }[];
  steps?: NarrationInput['steps'];
  meaningful: boolean;
  enteredDanger?: boolean;
};

// Only critical warnings need exact delivery. The GM tells the rest in context.
function report(adventure: Adventure, before: GameState, turn: Turn, line: string) {
  const { invitation } = turn;
  const closing = finished(turn.state)
    ? (turn.steps?.at(-1) ?? turn).observations.at(-1)
    : undefined;
  const warnings = (turn.warnings ?? []).filter(warning =>
    !(line === turn.reply && line.includes(warning)) && !(closing?.includes(warning) && line.includes(closing)));
  for (const warning of warnings) {
    // Moving a warning to the end must leave every authored quotation intact.
    const without = line.replaceAll(warning, '');
    if ((turn.steps ?? [turn]).every(({ literal }) => !literal || without.includes(literal))) line = without;
  }
  // Keep a confirmed ending last when the engine supplied its wording.
  const ending = closing && line.endsWith(closing) ? closing : '';
  const body = ending ? line.slice(0, -ending.length) : line;
  let reply = [body.trim(), ...warnings, ending].filter(Boolean).join(' ') + invitation;
  for (const id of turn.state.revealedObjectives ?? []) {
    if (before.revealedObjectives?.includes(id)) continue;
    const goal = adventure.objectives.find(entry => entry.id === id)!;
    const notice = 'New optional objective: ' + goal.text;
    if (!reply.includes(notice)) reply += ' ' + notice;
  }
  return reply;
}

function progressed(before: GameState, turn: Resolution) {
  return (
    turn.outcome === 'succeeded' ||
    turn.state.location !== before.location ||
    turn.state.encounter !== before.encounter ||
    turn.state.won !== before.won ||
    turn.state.lost !== before.lost ||
    turn.state.quit !== before.quit ||
    (turn.state.properties !== before.properties && JSON.stringify(turn.state.properties) !== JSON.stringify(before.properties)) ||
    turn.state.random !== before.random ||
    (turn.state.positions !== before.positions && JSON.stringify(turn.state.positions) !== JSON.stringify(before.positions)) ||
    (turn.state.previousLocations !== before.previousLocations && JSON.stringify(turn.state.previousLocations) !== JSON.stringify(before.previousLocations)) ||
    turn.state.clues.length > before.clues.length ||
    turn.state.cues.length > before.cues.length
  );
}

function enteredDanger(a: Adventure, before: GameState, after: GameState) {
  return after.encounter?.stage === 'listening' && (before.encounter?.stage === 'quiet' ||
    room(a, before.location) !== room(a, after.location));
}

// Each operation must use the current public vocabulary.
function offered(b: Briefing, action: Action, allowUnpaired = false) {
  const known = (id: string) => b.objects.some((o) => o.id === id);
  const { verb, target, destination } = action;
  const rows = b.actions.filter(row => row.verb === verb && (!target || target === row.targetId));
  return (
    (standard.some((v) => v === verb) || b.actions.some((a) => a.verb === verb)) &&
    (!target || allowUnpaired || standard.some(v => v === verb) || !!offeredInteraction(b, verb, target)) &&
    (!action.parameters || rows.some(row => row.parameters &&
      objectArguments(row.parameters, action.parameters).every(known))) &&
    (!target || (verb === 'move' ? b.routes.some((r) => r.id === target) : known(target))) &&
    (!destination || ['here', 'unknown'].includes(destination) || known(destination))
  );
}

function stoppingPoint(turn: Turn, count: number): Evidence['stop'] {
  if (turn.outcome === 'clarify' || turn.outcome === 'cancelled') return 'control';
  if (turn.state.lost) return 'loss';
  if (turn.state.won || turn.state.quit) return 'finished';
  if (turn.interrupted) return 'interrupted';
  if (turn.outcome !== 'succeeded' && turn.outcome !== 'observed') return 'blocked';
  if (count === maxActions) return 'limit';
}

// A move is one recovery boundary. Collect the same public
// evidence and fallback, even if the last step failed or raised a question.
function combine(a: Adventure, turns: Turn[], last = turns.at(-1)!): Turn {
  const firstReading = turns.find(t => t.notices?.length || t.outcome === 'observed');
  const replies = turns.map((t) => t.reply);
  if (firstReading) {
    const readings = changedReadings(a, firstReading.state, last.state).filter(line => !last.reply.includes(line));
    const ending = finished(last.state) && last.observations.at(-1);
    if (readings.length && ending && last.reply.endsWith(ending)) {
      replies.pop();
      replies.push(last.reply.slice(0, -ending.length).trimEnd(), ...readings, ending);
    } else replies.push(...readings);
  }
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

function execute(a: Adventure, state: GameState, request: Exclude<Proposal, { kind: 'hint' | 'score' }>, text: string): Turn {
  const turn = resolve(a, state, request, text);
  return {
    ...turn,
    ...(request.kind === 'action' && request.verb === 'drop' && turn.outcome === 'succeeded' && {
      drops: [{ item: a.objects.find((o) => o.id === request.target)!.name, location: place(a, place(a, state.location).dropsTo ?? state.location).name }],
    }),
    meaningful: progressed(state, turn),
    invitation: afterMove(a, state, turn),
    enteredDanger: enteredDanger(a, state, turn.state),
  };
}

// A known stop can carry the next-turn result to the narrator. If narration
// itself ended the order, the caller appends the authored result instead.
function finishOrder(a: Adventure, turns: Turn[]) {
  const last = turns.at(-1)!;
  if (!turns.some(turn => turn.tookStep)) return;
  const next = prepareTurn(a, last.state, true);
  if (!next) return;
  last.state = next.state;
  last.meaningful = true;
  const updated = next.state.pending.length ? briefing(a, next.state) : undefined;
  const stale = updated && next.state.pending.some(option => !offered(updated, option));
  if (stale) next.state.pending = [];
  if (stale || finished(next.state)) {
    last.invitation = '';
    // Never offer a choice that an ending or automatic event has withdrawn.
    if (last.outcome === 'clarify') {
      last.outcome = 'no_action';
      last.observations = [];
      last.reply = '';
    }
  }
  last.observations.push(...next.observations);
  last.guidance.push(...next.guidance);
  const from = last.warnings?.length ? 0 : next.observations.findIndex(text => next.warnings.includes(text));
  if (from >= 0) last.warnings = [...new Set([...(last.warnings ?? []), ...next.observations.slice(from)])];
  const text = next.observations.join(' ');
  last.reply = [last.reply, text].filter(Boolean).join(' ');
  return text;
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
  writer: GameMaster['writeHint'],
): Promise<{ turn: Turn; line?: string } | { state: GameState; reply: string }> {
  let state = dismiss(start);
  let current = briefing(a, state);
  const turns: Turn[] = [];
  const earlierScenes: Briefing[] = [];
  const reads = new Set<string>();
  let stop: Evidence['stop'];
  let requestedControl: 'hint' | 'score' | undefined;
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
      const held = new Set(current.objects.filter(o => o.held).map(o => o.id));
      const items = current.objects.filter(o =>
        (subject === 'scene' || o.held || (o.inside && held.has(o.inside))) && (!target || o.id === target));
      if (target !== undefined && (!target || !items.length)) invalid();
      const key = JSON.stringify([turns.length, subject, target]);
      if (reads.size >= 2 || reads.has(key)) invalid();
      reads.add(key);
      return { briefing: current, remaining: remaining(), read: { scope: subject, complete: !target, items } };
    }
    const request = validateProposal(a, value);
    if ((request.kind === 'hint' || request.kind === 'score') && !turns.length) {
      requestedControl = request.kind;
      stop = 'control';
      return { briefing: current, remaining: remaining(), stop };
    }
    if (request.kind !== 'action' && request.kind !== 'clarify' && request.kind !== 'cancel') invalid();
    if (request.kind === 'cancel' && (turns.length || !state.pending.length)) invalid();
    const options = request.kind === 'clarify' ? request.options : request.kind === 'action' ? [request] : [];
    // A target from an earlier scene in this order can go out of reach.
    // Refuse the whole step without running its guards or confirming guessed IDs.
    const unpaired = request.kind === 'action' && !offered(current, request) &&
      offered(current, request, true) && !earlierScenes.some(scene => offered(scene, request));
    const unavailable = !unpaired && options.some(action => !offered(current, action));
    if (unavailable && (request.kind !== 'action' || !earlierScenes.some(scene => offered(scene, request)))) invalid();
    if (request.kind === 'clarify' && options.some((action) => !compatibleTarget(a, action))) invalid();
    // Separate enums allow a visible object to be paired with the wrong verb.
    // Stop without running that verb's guards, charging time or revealing its real target.
    const refusal = unavailable ? 'That is no longer available from here.'
      : unpaired ? "You can't do that with it." : undefined;
    const turn: Turn =
      refusal
        ? {
            state,
            request: { kind: 'unsupported' },
            outcome: unavailable ? 'blocked' : 'no_action',
            observations: [unavailable ? refusal : 'That action does not apply to the chosen target. Nothing changed in this step.'],
            guidance: [],
            direct: false,
            meaningful: false,
            invitation: '',
            reply: refusal,
          }
        : execute(a, state, request, text);
    if (request.kind === 'action' && request.verb === 'move' && !current.routes.length &&
        turn.outcome === 'blocked' && !current.dark && state.location === turn.state.location &&
        !turn.interrupted && !finished(turn.state))
      turn.reply += ' ' + scene(a, turn.state).description;
    turns.push(turn);
    if (stoppingPoint(turn, turns.length)) finishOrder(a, turns);
    earlierScenes.push(current);
    return evidence(turn, current);
  }

  function evidence(turn: Turn, before: Briefing): Evidence {
    state = turn.state = rememberExits(a, turn.state);
    current = briefing(a, state);
    const { outcome, observations, guidance, discovery, literal, notices, warnings } = turn;
    stop = stoppingPoint(turn, turns.length);
    return {
      briefing: current,
      remaining: remaining(),
      stop,
      result: {
        outcome,
        ...(turn.event?.count && { performedCount: turn.event.count }),
        observations: [...observations],
        ...(guidance?.length && { guidance: [...guidance] }),
        discovery,
        literal,
        notices,
        warnings,
        facts: narrationFacts(before, current),
      },
    };
  }

  // A lookup, retry or duplicate can leave only a narration request.
  // Settle the same order once, before the adapter sends the final facts.
  function closeOrder() {
    if (stop || !turns.length) return;
    finishOrder(a, turns);
    const final = evidence(turns.at(-1)!, earlierScenes.at(-1)!);
    stop = final.stop ?? 'limit';
    return { ...final, stop, remaining: { actions: 0, reads: 0 } };
  }

  let line: string | undefined;
  try {
    line = await ask({ text, briefing: current }, perform, closeOrder);
  } catch (error) {
    // A transport failure cannot roll back an accepted ruling or rerun a tool.
    if (!turns.length && !requestedControl) throw error;
    if (!stop && turns.length) turns.at(-1)!.reply += ' The Game Master was interrupted. Only the actions shown took effect.';
  }
  if (requestedControl === 'score') return scoreInquiry(a, start);
  if (requestedControl === 'hint') return hint(a, state, text, writer);
  if (!turns.length) {
    if (typeof line !== 'string' || !line.trim() || line.length > 900 || /[\r\n]/.test(line)) invalid();
    return { state, reply: line.trim() };
  }
  const postscript = !stop && finishOrder(a, turns);
  if (postscript && line?.trim()) line += " " + postscript;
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
    interaction?: string;
    awaiting?: string;
    answeredChoice?: boolean;
    enteredDanger?: boolean;
  };
}> {
  const command = text.trim();
  if (state.lost) return { state, reply: state.lossText! };
  if (state.quit) return { state, reply: state.quitText! };
  if (state.won) return { state, reply: 'Your journey is complete. Choose Play again to begin a new run.' };
  if (/^hint[.!?]*$/i.test(command) || command.toLowerCase() === 'hint solution')
    return hint(adventure, state, command, gm.writeHint, command.toLowerCase() === 'hint solution');
  const info = control(adventure, state, command);
  if (info && !('action' in info)) return info;
  const start = state;
  state = dismiss(state);

  const selection = command.toLowerCase().replace(/[.!]+$/, '');
  const ordinal = ['first', 'second', 'third'].indexOf(selection);
  const selected = /^\d$/.test(selection) ? state.pending[Number(selection) - 1] : state.pending[ordinal];
  const choices = state.pending.filter((option) => matchesChoice(adventure, state, option, selection));
  const before = briefing(adventure, state);
  const choice = info ? undefined : selected ?? (choices.length === 1 ? choices[0] : undefined);
  if (choice && (!offered(before, choice) || !compatibleTarget(adventure, choice)))
    return { state: { ...state, pending: [] }, reply: 'Those choices have changed. What do you want to do now?' };
  const back =
    ['retreat', 'back'].includes(selection) && !command.includes('?') && before.routes.find((r) => r.wayBack);
  const bearing = direction(command, before);
  const local = info ? { kind: 'action' as const, verb: info.action } :
    state.pending.length && selection === 'cancel'
      ? { kind: 'cancel' as const }
      : (choice ?? (back ? { kind: 'action', verb: 'move', target: back.id } : bearing));
  let turn: Turn;
  if (!local) {
    if (!gm.converse) invalid();
    const result = await converse(adventure, start, command, gm.converse, gm.writeHint);
    if (!('turn' in result)) return result;
    turn = result.turn;
    // The model already supplied its prose. Use the same literal, fallback
    // and warning checks as the proposed-action path, without another call.
    gm = { ...gm, presentation: 'world', narrate: async () => ({ outcome: turn.outcome, line: result.line }) };
  } else {
    if (choice) validateProposal(adventure, { kind: 'clarify', options: state.pending });
    turn = execute(adventure, state, local, command);
    finishOrder(adventure, [turn]);
  }
  const proposal = turn.request;
  turn.state = rememberExits(adventure, turn.state);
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
      if (step.outcome === 'succeeded' || (step === steps.at(-1) && finished(turn.state)))
        changed.push(...step.observations);
      if (step.discovery) changed.push(step.discovery.observation);
      if (step.literal) changed.push(step.literal);
    }
  const last = steps?.at(-1);
  const awaiting = last?.outcome === 'clarify' && !turn.state.pending.length ? turn.interaction ?? last.action : undefined;
  const event = {
    action,
    ...(!steps && turn.interaction && { interaction: turn.interaction }),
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
        option.method === proposal.method &&
        option.destination === proposal.destination &&
        parameterKey(option.parameters) === parameterKey(proposal.parameters),
    )
      ? { answeredChoice: true }
      : {}),
    ...(awaiting && { awaiting }),
    ...(turn.enteredDanger && { enteredDanger: true }),
  };
  const baseline = (gm.presentation ?? 'baseline') === 'baseline';
  if (
    info || (adventure.verbatim && (turn.tookStep || steps)) ||
    !gm.narrate ||
    // A bare compass shortcut already has the complete authored scene and notices.
    (gm.converse && bearing && local === bearing && !turn.state.won) ||
    (baseline && turn.direct) ||
    turn.outcome === 'clarify' ||
    turn.outcome === 'cancelled'
  )
    return { state: turn.state, reply: report(adventure, state, turn, turn.reply), event };

  const reply = await narrate(gm, {
    warnings: turn.warnings,
    notices: turn.notices,
    request: turn.request,
    steps,
    observations: turn.observations,
    discovery: turn.discovery,
    literal: turn.literal,
    guidance: turn.guidance,
    direct: turn.direct,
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
  if (!steps && proposal.kind === 'unsupported' && gm.converse) return { state, reply: report(adventure, state, turn, reply) };
  return { state: turn.state, reply: report(adventure, state, turn, reply), event };
}
