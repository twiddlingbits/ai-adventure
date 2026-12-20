import { at } from './locations.ts';
import { isParameterTest } from '../format/parameters.ts';
import { alternatives, conditionList, interactionKey, interactionRef, type Adventure, type Hint } from '../format/adventure.ts';
import { discoveries, holds, scene, type GameState, type Resolution } from './game.ts';

function available(a: Adventure, s: GameState) {
  const topics = new Map<string, Hint>();
  for (const hint of a.hints ?? []) {
    const key = hint.topic.toLowerCase();
    if (topics.has(key) || (hint.location && !at(a, s.location, hint.location))) continue;
    if (!hint.if || holds(a, s, hint.if)) topics.set(key, hint);
  }
  return topics;
}

// Only the literal command path supplies a confirmation. The model can request
// the next hint but cannot choose a topic, select a level or accept an offer.
export function hint(a: Adventure, s: GameState, topic = '') {
  const state = { ...s };
  delete state.hintOffer;
  if (topic === 'cancel') return { state, reply: 'All right. No more hints for now.' };
  const topics = available(a, s);
  const confirm = topic === 'solution';
  const choices = [...topics.values()];
  const record = confirm
    ? choices.find((h) => h.id === s.hintOffer)
    : (topics.get(topic) ?? (!topic && choices.length === 1 ? choices[0] : undefined));
  const shown = state.advice.filter((entry) => entry.id === record?.id);
  if (confirm && (!record || shown.length !== 2 || shown[0].level !== 'nudge' || shown[1].level !== 'clue'))
    return { state, reply: 'No solution is on offer. Type HINT to ask for help.' };
  if (!record) {
    if (!topics.size) return { state, reply: 'There are no hints here. Try GOALS or look around.' };
    const options = choices.map((h) => 'HINT ' + h.topic).join(' or ');
    return { state, reply: `Which topic? Type ${options}.` };
  }
  if (shown.length === 3) return { state, reply: 'You can review all the hints for this topic in JOURNAL.' };
  let reply = '';
  if (confirm || shown.length < 2) {
    const level = confirm ? 'solution' : shown.length ? 'clue' : 'nudge';
    state.advice = [...state.advice, { id: record.id, level }];
    reply = record[level];
  }
  if (!confirm && shown.length) {
    state.hintOffer = record.id;
    reply = `${reply} Type HINT SOLUTION to reveal the answer.`.trim();
  }
  return { state, reply };
}

function journal(a: Adventure, s: GameState) {
  const clues = discoveries(a, s);
  const advice = s.advice.map(({ id, level }) => {
    const h = a.hints!.find((hint) => hint.id === id)!;
    return `${h.topic} (${level}) · ${h[level]}`;
  });
  if (!clues.length && !advice.length) return '';
  return [clues.length && ['Discoveries', ...clues].join('\n'), advice.length && ['Hints', ...advice].join('\n')]
    .filter(Boolean)
    .join('\n\n');
}

export function control(a: Adventure, state: GameState, command: string) {
  const raw = command.toLowerCase();
  if (raw === 'hint solution' || raw === 'hint cancel') return hint(a, state, raw.slice(5));
  const words = raw.replace(/[.!?]+$/, '').trim();
  if (words === 'hint') return hint(a, state);
  // A guessed topic must behave the same whether hidden or absent.
  if (raw.startsWith('hint ') && raw !== 'hint please') {
    const topic = raw.slice(5);
    if (/^[\p{L}\p{N}-]+$/u.test(topic) || available(a, state).has(topic)) return hint(a, state, topic);
  }
  if (words === 'hint solution' || words === 'hint cancel')
    return {
      state,
      reply: state.hintOffer
        ? raw.startsWith('hint cancel')
          ? 'Type HINT CANCEL or keep playing.'
          : 'Type HINT SOLUTION to reveal the answer.'
        : 'No solution is on offer. Type HINT to ask for help.',
    };

  switch (words) {
    case 'help':
      return {
        state,
        reply: `${a.title} · Classic mode follows the adventure’s rules. Try LOOK or give several actions in order. Longer requests may stop partway. INVENTORY (INV or I) shows what you carry. EXITS shows routes and GOALS lists your main and optional objectives. HINT offers help in stages. JOURNAL recalls discoveries, hints and optional objectives. SAVE names a checkpoint. RESTORE lists saved turns. UNDO steps back one command at a time. RESTART offers a new run. QUIT returns home.`,
      };
    case 'journal':
    case 'goals': {
      const { objective, optionalObjectives } = scene(a, state);
      const notes = optionalObjectives?.map(goal =>
        (goal.completed ? 'Optional · complete: ' : 'Optional: ') + goal.text).join('\n');
      if (words === 'goals') return { state, reply: [objective, notes].filter(Boolean).join('\n') };
      const reply = [notes, journal(a, state)].filter(Boolean).join('\n\n');
      return { state, reply: reply || 'Your journal is empty. Examine things or ask for a HINT.' };
    }
    case 'exits':
      return { state, reply: scene(a, state).exits.join(' · ') || 'No exits are visible. Try looking around.' };
    case 'i':
    case 'inv':
    case 'inventory': {
      const inventory = scene(a, state).inventory;
      return {
        state,
        reply: inventory.length ? `You are carrying ${inventory.join(', ')}.` : 'You are carrying nothing.',
      };
    }
    case 'restart':
      return { state, reply: 'Choose Play again to start a new run.' };
  }
}

// A streak is about failed interactions, never the number of words or turns.
// This invitation stays outside the facts and text sent to the narrator.
export function afterMove(a: Adventure, before: GameState, turn: Resolution) {
  const { state, request, outcome } = turn;
  // A rejected request may return the original state. Never edit it in place.
  if (state === before) return '';
  delete state.hintOffer;
  if (outcome === 'succeeded' || state.clues.length > before.clues.length || state.cues.length > before.cues.length)
    delete state.attempts;
  if (state.lost || state.won || request.kind !== 'action' || outcome !== 'blocked') return '';
  const action = a.interactions.find(i => interactionKey(i) === turn.interaction);
  if (!action) return '';
  const id = interactionRef(a, action);
  // A puzzle hint needs a rejected guess. A reach or state blocker is not a guess.
  if (action.blockers?.some(rule => conditionList(rule.if).some(c => alternatives(c).some(isParameterTest))) && !turn.parameterRefusal) return '';
  const puzzle = [...available(a, state).values()].find((h) => h.attempt === id);
  if (!puzzle || state.advice.some((entry) => entry.id === puzzle.id && entry.level === 'solution')) {
    delete state.attempts;
    return '';
  }
  const previous = before.attempts?.id === id ? before.attempts.count : 0;
  state.attempts = { id, count: Math.min(previous + 1, 3) };
  return previous === 2 ? ` Type HINT ${puzzle.topic} if you'd like help.` : '';
}
