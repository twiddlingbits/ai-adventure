import {
  validateAdventure,
  type Adventure,
  type AdventureObject,
  type Condition,
  type Detail,
} from '../format/adventure.ts';
import type { Action, Briefing, NarrationInput, Proposal, Scene } from '../gm/contract.ts';

type Position = { kind: 'initial' | 'held' } | { kind: 'floor'; room: string } | { kind: 'inside'; container: string };

export interface GameState {
  room: string;
  positions: Record<string, Position>;
  counters: Record<string, number>;
  visits: Record<string, number>;
  won: boolean;
  clues: string[];
  cues: string[];
  focus: string | null;
  pending: Action[];
}

interface Turn {
  outcome: NarrationInput['outcome'];
  state: GameState;
  reply: string;
}

export function initialState(a: Adventure): GameState {
  validateAdventure(a);
  return {
    room: a.startRoom,
    visits: { [a.startRoom]: 1 },
    positions: Object.fromEntries(a.objects.map((o) => [o.id, { kind: 'initial' as const }])),
    counters: Object.fromEntries(a.counters.map((c) => [c.id, 0])),
    won: false,
    clues: [],
    cues: [],
    focus: null,
    pending: [],
  };
}

function visible(a: Adventure, s: GameState, id: string) {
  const p = s.positions[id];
  switch (p.kind) {
    case 'initial':
      return a.objects.find((o) => o.id === id)!.room === s.room;
    case 'floor':
      return p.room === s.room;
    case 'held':
      return true;
    case 'inside':
      return false; // The only storage operation so far is irreversible.
  }
}

function limit(a: Adventure, id: string) {
  return a.counters.find((c) => c.id === id)!.limit;
}

function holds(a: Adventure, s: GameState, c: Condition) {
  let result: boolean;
  if ('inside' in c) {
    const p = s.positions[c.inside];
    result = p.kind === 'inside' && p.container === c.container;
  } else if ('complete' in c) result = s.counters[c.complete] === limit(a, c.complete);
  else if ('partial' in c) result = s.counters[c.partial] > 0 && s.counters[c.partial] < limit(a, c.partial);
  else if ('near' in c) result = visible(a, s, c.near);
  else result = !s.clues.includes(c.unread);
  return c.not ? !result : result;
}

function details(a: Adventure, s: GameState, entries: Detail[] = []) {
  return entries.filter((d) => !d.if || d.if.every((c) => holds(a, s, c))).map((d) => d.text);
}

export function scene(a: Adventure, s: GameState): Scene {
  const room = a.rooms.find((r) => r.id === s.room)!;
  const inventory: string[] = [];
  const scenery: string[] = [];
  for (const o of a.objects) {
    if (!visible(a, s, o.id)) continue;
    switch (s.positions[o.id].kind) {
      case 'held':
        inventory.push(o.name);
        break;
      case 'initial':
        if (o.initialDescription) scenery.push(o.initialDescription);
        else if (o.portable) scenery.push(`You see a ${o.name.toLowerCase()}.`);
        break;
      case 'floor':
        scenery.push(`On the floor lies the ${o.name.toLowerCase()}.`);
        break;
    }
  }
  const view = s.won && room.departed ? [room.departed] : [...details(a, s, room.details), ...scenery, room.approach];
  return {
    location: room.name,
    description: [room.description, ...view].filter(Boolean).join(' '),
    exits: room.routes.map((route) => route.label),
    inventory,
    objective: s.won ? a.objectives.won : (details(a, s, a.objectives.when)[0] ?? a.objectives.start),
    won: s.won,
  };
}

export function briefing(a: Adventure, s: GameState): Briefing {
  const objects = a.objects
    .filter((o) => visible(a, s, o.id))
    .map((o) => ({
      id: o.id,
      name: o.name,
      aliases: [...o.aliases],
      portable: !!o.portable,
      status: details(a, s, o.status)[0],
    }));
  const actions: Briefing['actions'] = a.interactions.map((action) => {
    const { id, aliases, label, target, meaning, effect, requires } = action;
    // Only the public verb vocabulary is needed to reject a remote attempt.
    const local = visible(a, s, target);
    const available =
      local &&
      !s.won &&
      requires.every((rule) => holds(a, s, rule.if)) &&
      (effect.type !== 'store' || s.positions[effect.item].kind === 'held') &&
      (effect.type !== 'advance' || s.counters[effect.counter] < limit(a, effect.counter));
    return {
      id,
      aliases: [...aliases],
      available,
      label: local ? label : id,
      meaning: local ? meaning : 'No target here.',
      target: local ? target : undefined,
      argument: effect.type === 'store' ? 'item' : effect.type === 'advance' ? 'count' : undefined,
    };
  });
  return {
    premise: a.premise,
    voice: a.voice,
    mode: a.mode,
    scene: scene(a, s),
    objects,
    actions,
    visit: s.visits[s.room],
    routes: a.rooms
      .find((r) => r.id === s.room)!
      .routes.map(({ id, label, aliases }) => ({ id, label, aliases: [...aliases] })),
    focus: objects.some((o) => o.id === s.focus) ? s.focus : null,
    knownClues: a.objects
      .filter((o) => s.clues.includes(o.id))
      .flatMap((o) => [o.fact, o.clue].filter((value): value is string => Boolean(value))),
    pending: s.pending.map((option) => ({ ...option })),
  };
}

export function narrationFacts(before: Briefing, after: Briefing): NarrationInput['facts'] {
  const changed: string[] = [],
    unchanged: string[] = [];
  for (const key of ['location', 'inventory', 'objective', 'won'] as const) {
    const from = JSON.stringify(before.scene[key]),
      to = JSON.stringify(after.scene[key]);
    if (from === to) unchanged.push(`${key}: ${to}`);
    else changed.push(`${key}: ${from} → ${to}`);
  }
  for (const action of after.actions) {
    if (!action.target) continue;
    const list = before.actions.some((b) => b.id === action.id && b.available === action.available)
      ? unchanged
      : changed;
    list.push(`${action.label}: ${action.available ? 'available' : 'unavailable'}`);
  }
  return { changed, unchanged };
}

export function actionLabel(a: Adventure, action: Action): string {
  const label = a.interactions.find((i) => i.id === action.verb)?.label;
  if (label) return label;
  if (action.verb === 'move')
    return a.rooms.flatMap((r) => r.routes).find((r) => r.id === action.target)?.label ?? 'move';
  const target = a.objects.find((o) => o.id === action.target);
  return target ? `${action.verb} the ${target.name.toLowerCase()}` : action.verb;
}

function examine(a: Adventure, s: GameState, object: AdventureObject): Turn {
  const cue = object.cue && !s.cues.includes(object.id) && details(a, s, [object.cue])[0];
  const learned = (object.clue || object.fact) && !s.clues.includes(object.id);
  return {
    outcome: 'observed',
    state: {
      ...s,
      focus: object.id,
      cues: cue ? [...s.cues, object.id] : s.cues,
      clues: learned ? [...s.clues, object.id] : s.clues,
    },
    reply: [details(a, s, object.status)[0] ?? object.examination, object.clue, cue].filter(Boolean).join(' '),
  };
}

export function resolve(a: Adventure, previous: GameState, proposal: Proposal): Turn {
  const s: GameState = { ...previous, pending: [] };
  const room = a.rooms.find((r) => r.id === s.room)!;
  const target = 'target' in proposal ? a.objects.find((o) => o.id === proposal.target) : undefined;
  const nearby = target && visible(a, s, target.id) ? target : undefined;
  const answer = (outcome: Turn['outcome'], reply: string, changes?: Partial<GameState>): Turn => ({
    outcome,
    state: changes ? { ...s, ...changes } : s,
    reply,
  });
  const transfer = (id: string, position: Position) => ({ ...s.positions, [id]: position });

  switch (proposal.kind) {
    case 'clarify': {
      const options = proposal.options;
      if (
        options.some(
          (option) =>
            option.target &&
            !(option.verb === 'move' ? room.routes.some((r) => r.id === option.target) : visible(a, s, option.target)),
        )
      ) {
        return answer('blocked', 'You cannot see that from here.');
      }
      return answer(
        'clarify',
        `Which do you want to try first? ${options.map((opt, i) => `${i + 1}. ${actionLabel(a, opt)}`).join(' · ')}`,
        { pending: options.map((option) => ({ ...option })) },
      );
    }
    case 'cancel':
      return answer('cancelled', 'All right. What do you do?');
    case 'unsupported':
      return answer('no_action', 'An imaginative suggestion. Nothing happens.');
    case 'question': {
      if (target && !nearby) return answer('blocked', 'You cannot see that from here.');
      if (proposal.topic === 'inspect' && nearby) return examine(a, s, nearby);
      const response =
        details(a, s, nearby?.status)[0] ?? (proposal.topic === 'possibility' && details(a, s, nearby?.possibility)[0]);
      if (response) return answer('observed', response);
      if (proposal.topic === 'inspect') return answer('observed', scene(a, s).description);
      if (nearby && proposal.topic === 'visibility')
        return answer('observed', `You can see the ${nearby.name.toLowerCase()} here.`);
      return answer('no_action', 'You can look around or examine something nearby.');
    }
  }
  switch (proposal.verb) {
    case 'look':
      return answer('observed', scene(a, s).description);
    case 'examine':
      return nearby ? examine(a, s, nearby) : answer('clarify', 'What do you want to examine here?');
    case 'move': {
      const route = room.routes.find((exit) => exit.id === proposal.target);
      if (!route) return answer('blocked', 'There is no exit that way from here.');
      const visits = { ...s.visits, [route.to]: (s.visits[route.to] ?? 0) + 1 };
      const next = { ...s, room: route.to, visits, focus: null };
      return { outcome: 'succeeded', state: next, reply: scene(a, next).description };
    }
    case 'take': {
      if (!target) return answer('clarify', 'What do you want to take?');
      const p = s.positions[target.id];
      if (p.kind === 'inside' && visible(a, s, p.container)) return answer('blocked', 'That is out of reach.');
      if (!nearby) return answer('blocked', 'You cannot reach that from here.');
      if (!target.portable) return answer('blocked', `The ${target.name.toLowerCase()} stays where it is.`);
      if (p.kind === 'held') return answer('blocked', `You already have the ${target.name.toLowerCase()}.`);
      return answer('succeeded', `You take the ${target.name.toLowerCase()}.`, {
        positions: transfer(target.id, { kind: 'held' }),
        focus: target.id,
      });
    }
    case 'drop':
      if (!target || s.positions[target.id].kind !== 'held') return answer('blocked', 'You are not holding that.');
      return answer('succeeded', `You drop the ${target.name.toLowerCase()} onto the floor.`, {
        positions: transfer(target.id, { kind: 'floor', room: s.room }),
        focus: target.id,
      });
  }

  const action = a.interactions.find((i) => i.id === proposal.verb)!;
  const { effect, target: focus } = action;
  if (!visible(a, s, focus)) return answer('blocked', action.remote);
  if (target && target.id !== focus) return answer('blocked', 'You cannot do that there.');
  const failed = action.requires.find((rule) => !holds(a, s, rule.if));
  if (failed) return answer('blocked', failed.otherwise, { focus });
  switch (effect.type) {
    case 'store':
      if (proposal.item && proposal.item !== effect.item) return answer('blocked', effect.rejected);
      if (s.positions[effect.item].kind !== 'held') return answer('blocked', effect.missing);
      return answer('succeeded', effect.success, {
        positions: transfer(effect.item, { kind: 'inside', container: focus }),
        focus,
      });
    case 'advance': {
      const old = s.counters[effect.counter];
      const max = limit(a, effect.counter);
      if (old === max) return answer('blocked', 'That has already happened.');
      const value = old + Math.min(proposal.count ?? 1, max - old);
      return answer('succeeded', value === max ? effect.complete : effect.progress, {
        counters: { ...s.counters, [effect.counter]: value },
        focus,
      });
    }
    case 'finish':
      return answer('succeeded', effect.ending, { won: true, focus });
  }
}
