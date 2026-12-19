export const standard = ['look', 'examine', 'take', 'drop', 'move', 'sit', 'stand'] as const;

interface Named {
  id: string;
  aliases: string[];
}
export interface Route extends Named {
  to: string;
  label: string;
}

// Conditions refer only to existing facts. A list means all must hold.
export type Condition = (
  | { inside: string; container: string }
  | { complete: string }
  | { partial: string }
  | { near: string }
  | { unread: string }
) & { not?: boolean };
export interface Detail {
  if?: Condition[];
  text: string;
}

export interface Room {
  id: string;
  name: string;
  description: string;
  guidance?: string;
  details: Detail[];
  approach?: string;
  departed?: string;
  routes: Route[];
}

export interface AdventureObject extends Named {
  name: string;
  room: string;
  portable?: boolean;
  seat?: boolean;
  guidance?: string;
  initialDescription?: string;
  examination: string;
  status?: Detail[];
  possibility?: Detail[];
  cue?: Detail;
  clue?: string;
  fact?: string;
}

export interface Interaction extends Named {
  label: string;
  target: string;
  meaning: string;
  remote: string;
  guidance?: string;
  requires: { if: Condition; otherwise: string; event?: string }[];
  effect:
    | { type: 'store'; item: string; implicit: string[]; missing: string; rejected: string; success: string }
    | ({ type: 'advance'; counter: string; event: string; progress: string; complete: string } & (
        { repeat: 'stop' } | { repeat: 'continue'; after: string }
      ))
    | { type: 'finish'; ending: string };
}

export interface Adventure {
  formatVersion: 2;
  id: string;
  contentVersion: number;
  title: string;
  premise: string;
  voice: string;
  banter?: { voice: string; prefix: string };
  mode: 'Classic';
  startRoom: string;
  rooms: Room[];
  objects: AdventureObject[];
  counters: { id: string; limit: number }[];
  interactions: Interaction[];
  objectives: { start: string; when: Detail[]; won: string };
}

function check(ok: unknown, path: string, reason: string): asserts ok {
  if (!ok) throw new Error(`Invalid adventure at ${path}: ${reason}.`);
}

function fields(value: unknown, path: string, names: string) {
  check(value && typeof value === 'object' && !Array.isArray(value), path, 'expected an object');
  for (const key of Object.keys(value)) check(names.split(' ').includes(key), path + '.' + key, 'unknown field');
}

function text(value: unknown, path: string, limit = 500) {
  check(typeof value === 'string' && value.trim(), path, 'expected non-empty text');
  check(value.length <= limit, path, `expected at most ${limit} characters`);
}

function guidance(entry: { guidance?: string }, path: string) {
  if (entry.guidance !== undefined) text(entry.guidance, path + '.guidance', 220);
}

function list<T>(value: T[], path: string): T[] {
  check(Array.isArray(value), path, 'expected a list');
  return value;
}

function id(value: unknown, path: string) {
  check(
    typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value) && value !== 'constructor',
    path,
    'invalid ID',
  );
}

function index<T extends { id: string }>(values: T[], path: string) {
  const result = new Map<string, T>();
  list(values, path).forEach((entry, i) => {
    id(entry?.id, `${path}[${i}].id`);
    check(!result.has(entry.id), path, 'duplicate ID ' + entry.id);
    result.set(entry.id, entry);
  });
  return result;
}

function aliases(entry: Named, path: string) {
  list(entry.aliases, path + '.aliases').forEach((alias) => text(alias, path + '.aliases', 80));
}

export function validateAdventure(a: Adventure): void {
  fields(
    a,
    'story',
    'formatVersion id contentVersion title premise voice banter mode startRoom rooms objects counters interactions objectives',
  );
  check(a.formatVersion === 2, 'formatVersion', 'expected format 2');
  check(
    Number.isSafeInteger(a.contentVersion) && a.contentVersion > 0,
    'contentVersion',
    'expected a positive integer',
  );
  id(a.id, 'id');
  check(a.mode === 'Classic', 'mode', 'expected Classic');
  for (const key of ['title', 'voice', 'premise'] as const) text(a[key], key);
  if (a.banter !== undefined) {
    fields(a.banter, 'banter', 'voice prefix');
    for (const key of ['voice', 'prefix'] as const) text(a.banter[key], 'banter.' + key);
  }
  const rooms = index(a.rooms, 'rooms');
  const objects = index(a.objects, 'objects');
  const counters = index(a.counters, 'counters');
  const actions = index(a.interactions, 'interactions');
  check(rooms.has(a.startRoom), 'startRoom', 'unknown room');
  for (const counter of counters.values()) {
    const path = 'counters.' + counter.id;
    fields(counter, path, 'id limit');
    check(Number.isSafeInteger(counter.limit) && counter.limit > 0, path + '.limit', 'expected a positive integer');
  }
  function condition(c: Condition, path: string) {
    fields(c, path, 'inside container complete partial near unread not');
    check(c.not === undefined || typeof c.not === 'boolean', path + '.not', 'expected boolean');
    if ('inside' in c) {
      fields(c, path, 'inside container not');
      check(
        objects.get(c.inside)?.portable && objects.get(c.container) && !objects.get(c.container)?.portable,
        path,
        'expected a portable item and a fixed container',
      );
    } else if ('partial' in c || 'complete' in c) {
      fields(c, path, 'partial' in c ? 'partial not' : 'complete not');
      check(counters.has('partial' in c ? c.partial : c.complete), path, 'unknown counter');
    } else {
      fields(c, path, 'near' in c ? 'near not' : 'unread not');
      check('near' in c ? objects.has(c.near) : objects.get(c.unread)?.clue, path, 'unknown object or clue');
    }
  }
  function details(entries: Detail[], path: string) {
    list(entries, path).forEach((entry, i) => {
      const here = `${path}[${i}]`;
      fields(entry, here, 'if text');
      text(entry.text, here + '.text');
      if (entry.if !== undefined) list(entry.if, here + '.if').forEach((c) => condition(c, here + '.if'));
    });
  }
  fields(a.objectives, 'objectives', 'start when won');
  text(a.objectives.start, 'objectives.start');
  text(a.objectives.won, 'objectives.won');
  details(a.objectives.when, 'objectives.when');
  for (const room of rooms.values()) {
    const path = 'rooms.' + room.id;
    fields(room, path, 'id name description details approach departed routes guidance');
    guidance(room, path);
    text(room.name, path + '.name');
    text(room.description, path + '.description');
    for (const key of ['approach', 'departed'] as const) if (room[key] !== undefined) text(room[key], path + '.' + key);
    details(room.details, path + '.details');
    for (const exit of index(room.routes, path + '.routes').values()) {
      const here = path + '.routes.' + exit.id;
      fields(exit, here, 'id to label aliases');
      check(rooms.has(exit.to), here + '.to', 'unknown destination');
      aliases(exit, here);
      text(exit.label, here + '.label');
    }
  }
  for (const obj of objects.values()) {
    const path = 'objects.' + obj.id;
    fields(
      obj,
      path,
      'id name aliases room portable seat initialDescription examination status possibility cue clue fact guidance',
    );
    check(!['here', 'unknown'].includes(obj.id), path + '.id', 'reserved destination');
    guidance(obj, path);
    check(obj.seat === undefined || typeof obj.seat === 'boolean', path + '.seat', 'expected boolean');
    check(!obj.seat || !obj.portable, path + '.seat', 'expected a fixed seat');
    check(rooms.has(obj.room), path + '.room', 'unknown initial placement');
    check(obj.portable === undefined || typeof obj.portable === 'boolean', path + '.portable', 'expected boolean');
    aliases(obj, path);
    text(obj.name, path + '.name');
    text(obj.examination, path + '.examination');
    for (const key of ['initialDescription', 'clue', 'fact'] as const)
      if (obj[key] !== undefined) text(obj[key], path + '.' + key);
    for (const key of ['status', 'possibility'] as const)
      if (obj[key] !== undefined) details(obj[key], path + '.' + key);
    if (obj.cue !== undefined) details([obj.cue], path + '.cue');
  }
  for (const action of actions.values()) {
    const path = 'interactions.' + action.id;
    fields(action, path, 'id label target meaning aliases remote requires effect guidance');
    guidance(action, path);
    check(!standard.some((verb) => verb === action.id), path, 'reserved action ID');
    check(objects.has(action.target), path + '.target', 'unknown object');
    aliases(action, path);
    for (const key of ['label', 'meaning', 'remote'] as const) text(action[key], path + '.' + key);
    list(action.requires, path + '.requires').forEach((rule, i) => {
      const here = `${path}.requires[${i}]`;
      fields(rule, here, 'if otherwise event');
      if (rule.event !== undefined) text(rule.event, here + '.event');
      condition(rule.if, here + '.if');
      text(rule.otherwise, here + '.otherwise');
    });
    const effect = action.effect;
    const here = path + '.effect';
    switch (effect?.type) {
      case 'store':
        fields(effect, here, 'type item implicit missing rejected success');
        list(effect.implicit, here + '.implicit').forEach((phrase) => text(phrase, here + '.implicit'));
        check(objects.get(effect.item)?.portable, here + '.item', 'expected a portable item');
        check(!objects.get(action.target)?.portable, path + '.target', 'expected a fixed receptacle');
        for (const key of ['missing', 'rejected', 'success'] as const) text(effect[key], here + '.' + key);
        break;
      case 'advance':
        check(effect.repeat === 'stop' || effect.repeat === 'continue', here + '.repeat', 'expected stop or continue');
        fields(
          effect,
          here,
          'type counter event progress complete repeat' + (effect.repeat === 'continue' ? ' after' : ''),
        );
        text(effect.event, here + '.event');
        if (effect.repeat === 'continue') text(effect.after, here + '.after');
        check(counters.has(effect.counter), here + '.counter', 'unknown counter');
        text(effect.progress, here + '.progress');
        text(effect.complete, here + '.complete');
        break;
      case 'finish':
        fields(effect, here, 'type ending');
        text(effect.ending, here + '.ending');
        break;
      default:
        check(false, here, 'unsupported operation');
    }
  }
}
