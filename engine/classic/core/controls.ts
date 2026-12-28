import { alternatives, conditionList, interactionKey, interactionRef, type Adventure } from '../format/adventure.ts';
import { isParameterTest } from '../format/parameters.ts';
import type { GameMaster, Advice } from '../gm/contract.ts';
import { canQuit, discoveries, finished, holds, inventoryText, scene, scoreView, visibleGoals, type GameState, type Resolution } from './game.ts';

function eligible(a: Adventure, s: GameState) {
  return visibleGoals(a, s).filter(goal => goal.gmSolution && (!goal.optional || !holds(a, s, goal.completedIf)));
}

export function dismiss(s: GameState) {
  if (!s.hintOffer) return s;
  const state = { ...s };
  delete state.hintOffer;
  return state;
}

export const noHint = 'No hint is available right now. Try GOALS or review your JOURNAL.';

export async function hint(a: Adventure, s: GameState, question: string, writer?: GameMaster['writeHint'], confirm = false) {
  const state = dismiss(s);
  const prior = s.advice.at(-1);
  if (confirm && (s.hintOffer !== s.location || prior?.level !== 'clue'))
    return { state, reply: 'No solution is on offer. Type HINT to ask for help.' };
  const current = scene(a, s);
  const solutions = eligible(a, s).map(goal => ({ objective: goal.optional ? goal.text : current.objective, steps: [...goal.gmSolution!] }));
  if (!solutions.length || !writer) return { state, reply: noHint };

  const level = confirm ? 'solution' : prior && prior.level !== 'solution' ? 'clue' : 'nudge';
  const answer = await writer({ question, level, solutions, scene: current,
    discoveries: discoveries(a, s), previous: structuredClone(s.advice.slice(-4)) });
  const reply = answer?.text?.trim();
  if (!reply || reply.length > 500 || /[\r\n]/.test(reply) ||
      (answer.kind !== 'clarification' && answer.kind !== 'nudge' && answer.kind !== level))
    throw Object.assign(new Error('Invalid hint reply.'), { name: 'InvalidProposal' });
  if (answer.kind === 'clarification') return { state, reply };
  const advice: Advice[] = [...s.advice.slice(-23), { level: answer.kind, text: reply }];
  if (answer.kind === 'clue')
    return { state: { ...state, advice, hintOffer: s.location }, reply: reply + ' Type HINT SOLUTION to reveal the answer.' };
  return { state: { ...state, advice }, reply };
}

function journal(a: Adventure, s: GameState) {
  const clues = discoveries(a, s);
  const advice = s.advice.map(({ level, text }) => level + ' · ' + text);
  if (!clues.length && !advice.length) return '';
  return [clues.length && ['Discoveries', ...clues].join('\n'), advice.length && ['Hints', ...advice].join('\n')]
    .filter(Boolean)
    .join('\n\n');
}

export function scoreInquiry(a: Adventure, state: GameState) {
  const { score, maxScore, rank } = scoreView(a, state);
  if (score === undefined) return { state, reply: 'This adventure has no running score.' };
  const total = maxScore === undefined ? String(score) : `${score} out of ${maxScore}`;
  return { state, reply: `Your score is ${total}.` + (rank ? ` Your rank is ${rank}.` : '') };
}

export function control(a: Adventure, state: GameState, command: string) {
  const raw = command.toLowerCase();
  if (raw === 'hint cancel') return { state: dismiss(state), reply: 'All right. No more hints for now.' };
  const words = raw.replace(/[.!?]+$/, '').trim();
  if (words === 'hint solution' || words === 'hint cancel')
    return { state, reply: 'Use the exact command HINT SOLUTION to accept an offer, or HINT CANCEL to decline.' };
  switch (words) {
    case 'score':
      // Older unscored adventures can have their own object action called score.
      if (!a.scoring && a.interactions.some(action => action.verb === 'score')) return;
      return scoreInquiry(a, state);
    case 'help':
      return {
        state,
        reply: `${a.title} · Want a puzzle nudge? Type HINT. For controls, try LOOK or give several actions in order. Longer requests may stop partway. INVENTORY (INV or I) shows what you carry. EXITS shows routes and GOALS lists your main and optional objectives. HINT offers help in stages. JOURNAL recalls discoveries, hints and optional objectives. ` +
          (a.inventoryTakesStep ? 'Checking inventory by command takes one step. The inventory panel is free. ' : '') +
          (a.scoring ? 'SCORE shows your current score. ' : '') +
          'SAVE names a checkpoint. RESTORE lists saved turns. UNDO steps back one command at a time. RESTART offers a new run. ' +
          (canQuit(a) ? 'QUIT is an action in this adventure. Use All adventures to return home.' : 'QUIT returns home.'),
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
    case 'inventory':
      if (a.inventoryTakesStep && !raw.includes('?')) return { action: 'inventory' as const };
      return { state, reply: inventoryText(a, state) };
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
  if (finished(state) || request.kind !== 'action' || outcome !== 'blocked') return '';
  const action = a.interactions.find(i => interactionKey(i) === turn.interaction);
  if (!action || !turn.blocker) return '';
  const id = interactionRef(a, action);
  // A puzzle hint needs a rejected guess. A reach or state blocker is not a guess.
  if (action.blockers?.some(rule => conditionList(rule.if).some(c => alternatives(c).some(isParameterTest))) && turn.blocker !== 'input') return '';
  if (!eligible(a, state).length) {
    delete state.attempts;
    return '';
  }
  const previous = before.attempts?.id === id ? before.attempts.count : 0;
  state.attempts = { id, count: Math.min(previous + 1, 3) };
  return previous === 2 ? ` Type HINT if you'd like help.` : '';
}
