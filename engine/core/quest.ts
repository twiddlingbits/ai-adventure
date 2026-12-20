import type { Adventure } from '../format/adventure.ts';
import type { GameState } from './game.ts';

// A story can offer one optional recovery. Focus is separate from possession.
// Endings define scores separately from the journal's delivery status.
export type QuestFocus = 'active' | 'paused' | 'abandoned';

export function questView(a: Adventure, s: GameState) {
  const q = a.quest;
  if (!q || !s.quest) return;
  const status = s.won ? (s.positions[q.item].kind === 'held' ? 'completed' : 'unfinished') : s.quest;
  return { title: q.title, objective: q.objective, status } as const;
}

export function trackQuest(a: Adventure, before: GameState, after: GameState) {
  const q = a.quest;
  if (!q) return;
  const held = after.positions[q.item].kind === 'held';
  if ((after.location === q.location && before.location !== q.location) || (held && before.positions[q.item].kind !== 'held'))
    after.quest = 'active';
  else if (before.location === q.location && after.location !== q.location && !held && before.quest === 'active')
    after.quest = 'paused';
}

export function questNote(a: Adventure, s: GameState) {
  const q = questView(a, s);
  if (!q) return '';
  const instruction = q.status === 'active' ? q.objective : '';
  return [`Side quest · ${q.status} · ${q.title}.`, instruction].filter(Boolean).join(' ');
}

export function chooseQuest(a: Adventure, state: GameState, command: string) {
  const focus =
    command === 'back to main quest' || command === 'pause side quest'
      ? 'paused'
      : command === 'abandon side quest'
        ? 'abandoned'
        : command === 'resume side quest' || command === 'side quest'
          ? 'active'
          : undefined;
  if (!focus) return;
  if (!state.quest) return { state, reply: 'There is no side quest in your journal.' };
  const next = { ...state, quest: focus } satisfies GameState;
  return { state: next, reply: questNote(a, next) };
}
