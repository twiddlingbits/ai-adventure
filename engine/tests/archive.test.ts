import assert from 'node:assert/strict';
import test from 'node:test';
import {
  briefing,
  initialState,
  play,
  scene,
  type Adventure,
  type GameMaster,
  type GameState,
} from '../index.ts';
import { action as op, operations, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';

// Private test for two ways of acquiring independent evidence.
const archive: Adventure = {
  formatVersion: 23,
  contentVersion: 1,
  id: 'archive',
  mode: 'Classic',
  title: 'The Midnight Shift',
  premise: 'The clerk denies entering the archive after midnight. Test her alibi.',
  gmVoice: 'Brief and procedural.',
  startingLocation: 'lobby',
  objectives: [{ id: 'alibi', text: 'Check the clerk’s alibi', won: 'Charge filed' }],
  endings: [{ outcome: 'win', after: 'accuse', text: 'You file the charge with both pieces of evidence.' }],
  locations: [
    {
      id: 'lobby',
      name: 'Lobby',
      description: 'A reader guards the archive door.',
      details: [],
      routes: [
        {
          id: 'north',
          label: 'North to the archive',
          aliases: ['north'],
          to: 'archive',
          visibleIf: [{ item: 'badge', inside: 'reader' }],
        },
      ],
    },
    {
      id: 'archive',
      name: 'Archive',
      description: 'A log and a tape recorder sit on the reporting desk.',
      details: [],
      routes: [],
    },
  ],
  objects: [
    { id: 'badge', name: 'Badge', aliases: [], startingLocation: 'lobby', portable: true, examination: 'A visitor pass.' },
    { id: 'reader', name: 'Reader', aliases: [], startingLocation: 'lobby', examination: 'A badge slot.', container: { access: 'depositOnly', capacity: 1, accepts: ['badge'] } },
    {
      id: 'log',
      name: 'Log',
      aliases: [],
      startingLocation: 'archive',
      examination: 'A hand has circled one entry.',
      discovery: [{ text: 'Key 17 entered at 00:15.', verbatim: true }],
    },
    { id: 'recorder', name: 'Recorder', aliases: [], startingLocation: 'archive', examination: 'The tape is rewound.' },
    { id: 'desk', name: 'Desk', aliases: [], startingLocation: 'archive', examination: 'A stack of blank forms.' },
  ],
  interactions: [
    {
      verb: 'give',
      gmActionMeaning: 'Hand over a pass.',
      aliases: ['give'],
      targetId: 'reader',
      parameters: { item: { type: 'object', required: true } },
      blockers: [
        { if: { 'parameters.item': { '!=': 'badge' } }, text: 'Wrong pass.' },
        { if: { notCarrying: 'badge' }, text: 'You need a pass.' },
      ],
      onSuccess: 'The reader swallows the badge. The north door opens.',
      effect: { type: 'moveObject', objectId: 'parameters.item', to: { inside: 'reader' } },
    },
    {
      verb: 'listen',
      gmActionMeaning: 'Play the recording.',
      aliases: ['listen'],
      targetId: 'recorder',
      blockers: [],
      effect: { type: 'discover', text: 'The clerk says she alone carries key 17.' },
    },
    {
      verb: 'accuse',
      gmActionMeaning: 'File a charge.',
      aliases: ['accuse'],
      targetId: 'desk',
      blockers: [
        { if: [{ notKnown: 'log' }], text: 'The form needs a time.' },
        { if: [{ notKnown: 'action:listen' }], text: 'The form needs a name.' },
      ],
    },
  ],
};
const move = (s: GameState, text: TestTurn) => playTurn(archive, s, text);

test('the archive needs a badge for entry and two independent discoveries to file a charge', async () => {
  const start = initialState(archive);
  assert.deepEqual(scene(archive, start).exits, []);
  assert.equal((await move(start, fixtureTurn('give badge', op("give", "reader", { parameters: { item: 'badge' } })))).state.location, 'lobby');
  const held = (await move(start, fixtureTurn('take badge', op("take", "badge")))).state;
  assert.equal((await move(held, 'north')).state.location, 'lobby');
  const paid = (await move(held, fixtureTurn('give badge to reader', op("give", "reader", { parameters: { item: 'badge' } })))).state;
  assert.deepEqual(paid.positions.badge, { kind: 'inside', container: 'reader' });
  const inside = (await move(paid, 'north')).state;
  assert.equal(inside.location, 'archive');
  assert.doesNotMatch(JSON.stringify(briefing(archive, inside)), /00:15|key 17|action:listen/i);
  assert.equal((await move(inside, fixtureTurn('accuse', op("accuse", "desk")))).state.won, false);
  for (const [first, second] of [
    [fixtureTurn('inspect log', op('examine', 'log')), fixtureTurn('listen', op('listen', 'recorder'))],
    [fixtureTurn('listen', op('listen', 'recorder')), fixtureTurn('inspect log', op('examine', 'log'))],
  ]) {
    const one = (await move(inside, first)).state;
    const repeated = (await move(one, first)).state;
    assert.deepEqual(repeated.clues, one.clues);
    assert.equal((await move(repeated, fixtureTurn('accuse', op("accuse", "desk")))).event?.outcome, 'blocked');
    const both = (await move(one, second)).state;
    assert.deepEqual([...both.clues].sort(), ['action:listen', 'log']);
    assert.equal((await move(both, fixtureTurn('accuse', op("accuse", "desk")))).state.won, true);
    assert.equal((await move(one, fixtureTurn('accuse', op("accuse", "desk")))).state.won, false);
  }
});

test('interactions without aliases are still offered by verb and require the authored evidence', async () => {
  const story = structuredClone(archive);
  delete story.interactions.find((i) => i.verb === 'listen')!.aliases;
  delete story.interactions.find((i) => i.verb === 'accuse')!.aliases;
  let state = initialState(story);
  for (const step of [fixtureTurn('take badge', op('take', 'badge')), fixtureTurn('give badge', op('give', 'reader', { parameters: { item: 'badge' } })), 'north', fixtureTurn('inspect log', op('examine', 'log'))])
    state = (await playTurn(story, state, step)).state;
  assert.deepEqual(state.clues, ['log']);
  assert.deepEqual(briefing(story, state).actions.find(({ verb }) => verb === 'listen')!.aliases, []);
  state = (await play(story, state, 'tilt recorder', operations(op("listen", "recorder")))).state;
  assert.ok(state.clues.includes('action:listen'));

  assert.equal((await play(story, state, 'send warning', operations(op("accuse", "desk")))).state.won, true);
});

test('known accepts only genuine discoveries, even with matching object and interaction IDs', () => {
  for (const known of ['recorder', 'listen', 'action:log', 'action:give', 'action:missing']) {
    const story = structuredClone(archive);
    story.interactions[2].blockers![0].if = [{ notKnown: known }];
    assert.throws(() => initialState(story), /accuse\.blockers\[0\]\.if\[0\]\.notKnown(?: refers to|: unknown discovery)/);
  }
  const story = structuredClone(archive);
  story.interactions[1].verb = 'log';
  story.interactions[2].blockers![1].if = [{ notKnown: 'action:log' }];
  const s = { ...initialState(story), location: 'archive', visits: { archive: 1 } };
  const available = (clues: string[]) =>
    briefing(story, { ...s, clues }).actions.find((a) => a.verb === 'accuse')!.available;
  assert.equal(available(['log']), false);
  assert.equal(available(['action:log']), false);
  assert.equal(available(['log', 'action:log']), true);
});

const door = {
  id: 'pass',
  topic: 'Door',
  location: 'lobby',
  attempt: 'give',
  nudge: 'Check your credentials.',
  clue: 'There is a slot in the reader.',
  solution: 'Give the badge to the reader.',
};
const charge = {
  id: 'charge',
  topic: 'Report',
  location: 'archive',
  attempt: 'accuse',
  nudge: 'Verify the time.',
  clue: 'Look for a circled entry.',
  solution: 'Inspect the log.',
};
const mystery: Adventure = {
  ...archive,
  hints: [
    door,
    {
      ...charge,
      id: 'name',
      if: [{ known: 'log' }],
      nudge: 'Who owns the key?',
      clue: 'Try the tape.',
      solution: 'Listen.',
    },
    charge,
    {
      ...charge,
      id: 'voice',
      topic: 'Voice',
      if: [{ notKnown: 'action:listen' }],
      nudge: 'Look for a voice.',
      clue: 'Sounds can survive.',
      solution: 'Play the recording.',
    },
  ],
};
const offline: GameMaster = {
  ...operations(),
  async narrate() {
    throw new Error('Unexpected narration');
  },
};
const ask = (s: GameState, text: string, gm = offline) => play(mystery, s, text, gm);
const lobby = initialState(mystery);
async function enter() {
  let state = lobby;
  for (const step of [fixtureTurn('take badge', op('take', 'badge')), fixtureTurn('give badge', op('give', 'reader', { parameters: { item: 'badge' } })), 'north']) state = (await playTurn(mystery, state, step)).state;
  return state;
}

test('only a current literal offer reveals a solution, including after resume and decline', async () => {
  assert.match((await ask(lobby, 'JOURNAL')).reply, /empty/);
  assert.match((await ask(lobby, 'EXITS')).reply, /No exits/);
  assert.equal((await ask(lobby, 'GOALS')).reply, mystery.objectives[0].text);
  assert.match((await ask(lobby, 'HELP')).reply, /LOOK.*HINT.*JOURNAL/);
  for (const text of ['hINt?!', 'please hint', 'hint please', 'Hint, please.', 'Could I have a hint?', 'Give me a hint!']) {
    const first = await ask(lobby, text, operations({ kind: 'hint' }));
    assert.equal(first.reply, door.nudge);
    assert.equal(first.event, undefined);
    assert.doesNotMatch((await ask(first.state, 'HINT SOLUTION')).reply, /Give the badge/);
  }
  assert.doesNotMatch((await ask(lobby, 'HINT SOLUTION?')).reply, /HINT SOLUTION/);
  const first = await ask(lobby, 'hint');
  const second = await ask(first.state, 'hint');
  assert.ok(second.reply.includes(door.clue));
  assert.match(second.reply, /HINT SOLUTION/);
  assert.doesNotMatch(second.reply, /CANCEL/);
  const offered: GameState = JSON.parse(JSON.stringify(second.state));
  const indirect = operations({ kind: 'hint' });
  assert.equal((await ask(lobby, 'I’m stuck on a puzzle', indirect)).reply, door.nudge);
  for (const text of [
    'HINT SOLUTION?',
    'hint solution please',
    'yes',
    'tell me “hint solution”',
    'I say hint',
    '“hint”',
    'Go ahead',
  ]) {
    const turn = await ask(offered, text, indirect);
    assert.deepEqual(turn.state.advice, offered.advice);
    assert.doesNotMatch(turn.reply, /Give the badge/);
  }
  await assert.rejects(
    ask(offered, 'yes', {
      async converse(_input, perform) {
        perform({ kind: 'hint', confirm: true });
        return '';
      },
    }),
    /invalid interpretation/,
  );
  assert.doesNotMatch((await ask(offered, 'HINT CANCEL?')).reply, /HINT SOLUTION/);
  const declined = await ask(offered, 'HINT CANCEL');
  const moved = await ask(offered, 'take badge', operations(op("take", "badge")));
  for (const stale of [declined.state, moved.state, { ...offered, location: 'archive' }]) {
    assert.doesNotMatch((await ask(stale, 'HINT SOLUTION')).reply, /Give the badge/);
  }
  const confirmed = await ask(offered, 'hint solution');
  assert.equal(confirmed.reply, door.solution);
  assert.deepEqual(confirmed.state.positions, lobby.positions);
  assert.deepEqual(confirmed.state.clues, []);
  assert.deepEqual(briefing(mystery, confirmed.state), briefing(mystery, lobby));
  assert.ok((await ask(confirmed.state, 'journal')).reply.includes(door.solution));
  assert.doesNotMatch((await ask(offered, 'journal')).reply, /Give the badge/);
  assert.doesNotMatch((await ask(confirmed.state, 'hint')).reply, /Give the badge/);
});

test('topic choices follow author order and journal records earned evidence in discovery order', async () => {
  const inside = await enter();
  const topics = await ask(inside, 'hint');
  assert.match(topics.reply, /HINT Report.*HINT Voice/);
  assert.doesNotMatch(topics.reply, /Door|Verify|key/);
  assert.deepEqual(topics.state.advice, []);
  assert.doesNotMatch((await ask(inside, 'hint door')).reply, /credentials/);
  const first = await ask(inside, 'HINT report');
  assert.equal(first.reply, charge.nudge);
  const other = await ask(first.state, 'hint VOICE');
  assert.match(other.reply, /Look for a voice/);
  const listened = await ask(other.state, 'listen', operations(op("listen", "recorder")));
  assert.ok((await ask(listened.state, 'HINT')).reply.includes(charge.clue));
  const read = await ask(listened.state, 'inspect log', operations(op("examine", "log")));
  const journal = await ask(read.state, 'journal');
  assert.match(journal.reply, /Discoveries.*clerk says.*Key 17 entered.*Hints.*Verify.*Look for a voice/s);
  assert.doesNotMatch(journal.reply, /circled|Play the recording/);
  assert.match((await ask(read.state, 'hint')).reply, /Who owns the key/);
  assert.doesNotMatch((await ask(listened.state, 'journal')).reply, /Key 17 entered/);
  assert.match((await ask(await enter(), 'journal')).reply, /empty/);
});

test('information and declining the solution leave numbered actions intact', async () => {
  const { state: pending } = await ask(lobby, 'take badge or inspect reader', operations({ kind: "clarify", options: [op("take", "badge"), op("examine", "reader")] }));
  assert.equal(pending.pending.length, 2);
  let state = pending;
  for (const text of ['hint', 'inventory', 'hint', 'goals', 'exits', 'journal', 'hint cancel']) {
    state = (await ask(state, text)).state;
    assert.deepEqual(state.pending, pending.pending);
  }
  for (const text of ['1', 'first']) {
    const selected = await ask(state, text);
    assert.equal(selected.state.positions.badge.kind, 'held');
    assert.deepEqual(selected.state.pending, []);
  }
});

test('invalid hint definitions identify the bad field', () => {
  for (const invalid of [
    { location: 'outside' },
    { topic: 'Solution' },
    { topic: 'cancel' },
    { attempt: 'look' },
    { if: [{ known: 'desk' }] },
    { solution: '' },
    { extra: true },
  ]) {
    assert.throws(
      () => initialState({ ...archive, hints: [{ ...door, ...invalid }] } as Adventure),
      new RegExp('hints.pass.' + Object.keys(invalid)[0]),
    );
  }
  assert.throws(() => initialState({ ...archive, hints: [door, door] }), /duplicate ID/);
  assert.throws(() => initialState({ ...archive, hints: [{ ...door, topic: 'x'.repeat(41) }] }), /at most 40/);
});
