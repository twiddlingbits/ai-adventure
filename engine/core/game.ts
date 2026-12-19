import { validateAdventure } from '../format/adventure.ts';
import type { Adventure, AdventureObject, Room } from '../format/adventure.ts';
import type { Action, Briefing, NarrationInput, Proposal, Scene } from '../gm/contract.ts';

type FarePosition = { kind: 'initial' | 'held' | 'spent' } | { kind: 'floor'; room: string };

export interface GameState {
  room: string;
  fare: FarePosition;
  rings: number;
  won: boolean;
  clues: string[];
  focus: string | null;
  pending: Action[];
}

interface Turn {
  outcome: NarrationInput['outcome'];
  state: GameState;
  reply: string;
}

export function initialState(adventure: Adventure): GameState {
  validateAdventure(adventure);
  return { room: adventure.startRoom, fare: { kind: 'initial' }, rings: 0, won: false, clues: [], focus: null, pending: [] };
}

function roomOf(adventure: Adventure, state: GameState): Room {
  return adventure.rooms.find(room => room.id === state.room)!;
}

function objectById(adventure: Adventure, id: string): AdventureObject {
  return adventure.objects.find(object => object.id === id)!;
}

function hasArrived(adventure: Adventure, state: GameState): boolean {
  return state.rings >= adventure.signal.threshold;
}

export function narrationFacts(adventure: Adventure, state: GameState): NarrationInput['facts'] {
  const arrived = hasArrived(adventure, state) && !state.won;
  return {
    fareHeld: state.fare.kind === 'held',
    farePaid: state.fare.kind === 'spent',
    arrived,
    canBoard: arrived && state.room === objectById(adventure, adventure.departure.object).room,
  };
}

function isVisible(adventure: Adventure, state: GameState, object: AdventureObject): boolean {
  if (object.id !== adventure.fare.item) return object.room === state.room;
  switch (state.fare.kind) {
    case 'held': return true;
    case 'initial': return object.room === state.room;
    case 'floor': return state.fare.room === state.room;
    case 'spent': return false;
  }
}

export function scene(adventure: Adventure, state: GameState): Scene {
  const room = roomOf(adventure, state);
  const item = objectById(adventure, adventure.fare.item);
  const arrived = hasArrived(adventure, state);
  let fareDetail: string | undefined;
  if (isVisible(adventure, state, item)) {
    if (state.fare.kind === 'initial') fareDetail = adventure.fare.initialDescription;
    if (state.fare.kind === 'floor') fareDetail = `On the floor lies the ${item.name.toLowerCase()}.`;
  }
  const paidDetail = state.fare.kind === 'spent' && !arrived && room.id === objectById(adventure, adventure.fare.slot).room
    ? adventure.fare.paidDetail : undefined;
  const view = state.won ? room.view?.departed : arrived ? room.view?.docked : room.view?.distant;
  return {
    location: room.name,
    description: [room.description, view, room.details, fareDetail, paidDetail, room.approach]
      .filter(Boolean).join(' '),
    exits: room.routes.map(route => route.label),
    inventory: state.fare.kind === 'held' ? [item.name] : [],
    objective: state.won ? adventure.objectives.won : arrived ? adventure.objectives.arrived : adventure.objectives.start,
    won: state.won,
  };
}

export function briefing(adventure: Adventure, state: GameState): Briefing {
  const objects = adventure.objects.filter(object => isVisible(adventure, state, object))
    .map(({ id, name, aliases, actions }) => ({ id, name, aliases: [...aliases], actions: [...actions] }));
  return {
    premise: adventure.premise,
    voice: adventure.voice,
    mode: adventure.mode,
    scene: scene(adventure, state),
    objects,
    routes: roomOf(adventure, state).routes.map(({ id, label, aliases }) => ({ id, label, aliases: [...aliases] })),
    focus: objects.some(object => object.id === state.focus) ? state.focus : null,
    knownClues: state.clues.flatMap(id => {
      const { clue, fact } = objectById(adventure, id);
      return [fact, clue].filter((value): value is string => Boolean(value));
    }),
    pending: state.pending.map(option => ({ ...option })),
  };
}

export function actionLabel(adventure: Adventure, action: Action): string {
  const target = action.target && objectById(adventure, action.target);
  if (action.verb === 'insert') return 'pay';
  if (action.verb === 'move') return adventure.rooms.flatMap(room => room.routes).find(route => route.id === action.target)?.label ?? 'move';
  return target ? `${action.verb} the ${target.name.toLowerCase()}` : action.verb;
}

export function checkTargets(adventure: Adventure, proposal: Proposal): void {
  function check(id: string | undefined, route = false): void {
    if (!id) return;
    const exists = route ? adventure.rooms.some(room => room.routes.some(exit => exit.id === id)) : objectById(adventure, id);
    if (!exists) throw new Error('The Game Master named an unknown target.');
  }
  if (proposal.kind === 'clarify') {
    for (const option of proposal.options) checkTargets(adventure, option);
  } else if (proposal.kind === 'action') {
    check(proposal.target, proposal.verb === 'move');
    check(proposal.item);
  } else if (proposal.kind === 'question') {
    check(proposal.target);
  }
}

function examine(state: GameState, object: AdventureObject): Turn {
  const clues = (object.clue || object.fact) && !state.clues.includes(object.id) ? [...state.clues, object.id] : state.clues;
  return { outcome: 'observed', state: { ...state, focus: object.id, clues }, reply: [object.examination, object.clue].filter(Boolean).join(' ') };
}

export function resolve(adventure: Adventure, previous: GameState, proposal: Proposal): Turn {
  checkTargets(adventure, proposal);
  const state = { ...previous, pending: [] };
  const room = roomOf(adventure, state);
  const item = objectById(adventure, adventure.fare.item);
  const slot = objectById(adventure, adventure.fare.slot);
  const signal = objectById(adventure, adventure.signal.object);
  const departure = objectById(adventure, adventure.departure.object);
  const target = 'target' in proposal && proposal.target ? objectById(adventure, proposal.target) : undefined;
  const visible = target && isVisible(adventure, state, target);
  const answer = (outcome: Turn['outcome'], reply: string, changes?: Partial<GameState>): Turn =>
    ({ outcome, state: changes ? { ...state, ...changes } : state, reply });

  switch (proposal.kind) {
    case 'clarify':
      return answer('clarify', `Which do you want to try first? ${proposal.options.map((option, index) => `${index + 1}. ${actionLabel(adventure, option)}`).join(' · ')}`,
        { pending: proposal.options.map(option => ({ ...option })) });
    case 'cancel': return answer('cancelled', 'All right. What do you do?');
    case 'unsupported': return answer('no_action', 'You can try looking around or tell me what you want to do here.');
    case 'question':
      if (target && !visible) return answer('blocked', 'You cannot see that from here.');
      if (proposal.topic === 'inspect' && target?.actions.includes('examine')) return examine(state, target);
      if (proposal.topic === 'possibility' && room.id === slot.room &&
          (target?.id === slot.id || target?.id === item.id) && isVisible(adventure, state, item)) {
        return answer('observed', adventure.fare.fit);
      }
      if (proposal.topic === 'inspect') return answer('observed', scene(adventure, state).description);
      return answer('no_action', 'You can look around or examine something nearby.');
  }

  switch (proposal.verb) {
    case 'look': return answer('observed', scene(adventure, state).description);
    case 'examine':
      return visible && target.actions.includes('examine') ? examine(state, target) : answer('clarify', 'What do you want to examine here?');
    case 'move': {
      const route = room.routes.find(exit => exit.id === proposal.target);
      if (!route) return answer('blocked', 'There is no exit that way from here.');
      const next = { ...state, room: route.to, focus: null };
      return { outcome: 'succeeded', state: next, reply: scene(adventure, next).description };
    }
    case 'take':
      if (!target) return answer('clarify', 'What do you want to take?');
      if (target.id === item.id && state.fare.kind === 'spent' && room.id === slot.room) {
        return answer('blocked', `The ${item.name.toLowerCase()} is inside the ${slot.name.toLowerCase()} and out of reach.`);
      }
      if (!visible) return answer('blocked', 'You cannot reach that from here.');
      if (target.id !== item.id || !target.actions.includes('take')) return answer('blocked', `The ${target.name.toLowerCase()} stays where it is.`);
      if (state.fare.kind === 'held') return answer('blocked', `You already have the ${item.name.toLowerCase()}.`);
      return answer('succeeded', `You take the ${item.name.toLowerCase()}.`, { fare: { kind: 'held' }, focus: item.id });
    case 'drop':
      if (target?.id !== item.id || state.fare.kind !== 'held') return answer('blocked', 'You are not holding that.');
      return answer('succeeded', `You drop the ${item.name.toLowerCase()} onto the floor.`, { fare: { kind: 'floor', room: room.id }, focus: item.id });
    case 'insert':
      if (room.id !== slot.room) return answer('blocked', 'There is nowhere to pay here.');
      if (proposal.target && proposal.target !== slot.id) return answer('blocked', 'You cannot pay there.');
      if (proposal.item && proposal.item !== item.id) return answer('blocked', `The ${slot.name.toLowerCase()} only has a round slot.`);
      if (state.fare.kind === 'spent') return answer('blocked', `The ${slot.name.toLowerCase()} already holds your fare.`);
      if (state.fare.kind !== 'held') return answer('blocked', 'You have no fare to put in the slot.');
      return answer('succeeded', adventure.fare.accepted, { fare: { kind: 'spent' }, focus: slot.id });
    case 'ring': {
      if (room.id !== signal.room || proposal.target && proposal.target !== signal.id) return answer('blocked', 'There is nothing you can ring there.');
      if (state.fare.kind !== 'spent') return answer('blocked', adventure.signal.unpaid, { focus: signal.id });
      if (hasArrived(adventure, state)) return answer('blocked', `The ${departure.name.toLowerCase()} is already here.`, { focus: signal.id });
      const rings = state.rings + Math.min(proposal.count ?? 1, adventure.signal.threshold - state.rings);
      const count = rings - state.rings;
      const heard = count === 1 ? '' : `You hear ${count} rings. `;
      return answer('succeeded', heard + (rings === adventure.signal.threshold ? adventure.signal.arrived : adventure.signal.partial), { rings, focus: signal.id });
    }
    case 'board':
      if (room.id !== departure.room || proposal.target && proposal.target !== departure.id) return answer('blocked', 'There is nothing you can board here.');
      if (!hasArrived(adventure, state)) return answer('blocked', adventure.departure.early, { focus: departure.id });
      return answer('succeeded', adventure.departure.ending, { won: true, focus: departure.id });
  }
}
