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
  formatVersion: 24,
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

const solutionSteps = [
  'Give the badge to the reader.',
  'Compare the circled log entry with the recording.',
  'File the charge when you can prove both who and when.',
];
const bonusSteps = ['Listen for the clerk’s secret recording number.'];
const mystery: Adventure = {
  ...archive,
  objectives: [
    { ...archive.objectives[0], gmSolution: solutionSteps },
    {
      id: 'voice', text: 'Verify the voice on the tape', optional: true,
      revealIf: { known: 'log' }, completedIf: { known: 'action:listen' },
      gmSolution: bonusSteps,
    },
  ],
};
type HintInput = Parameters<NonNullable<GameMaster['writeHint']>>[0];
const nudge = 'Check your credentials.';
const clue = 'There is a slot in the reader.';
const solution = solutionSteps[0];
const offline: GameMaster = {
  ...operations(),
  async writeHint({ level }) {
    return { kind: level, text: { nudge, clue, solution }[level] };
  },
  async narrate() {
    assert.fail('A hint does not use narration');
  },
};
const ask = (s: GameState, text: string, gm = offline) => play(mystery, s, text, gm);
const lobby = initialState(mystery);
async function enter(start = lobby) {
  let state = start;
  for (const step of [
    fixtureTurn('take badge', op('take', 'badge')),
    fixtureTurn('give badge', op('give', 'reader', { parameters: { item: 'badge' } })),
    'north',
  ]) state = (await playTurn(mystery, state, step)).state;
  return state;
}

test('only a current literal offer reveals a solution, including after resume and decline', async () => {
  assert.match((await ask(lobby, 'JOURNAL')).reply, /empty/i);
  assert.match((await ask(lobby, 'EXITS')).reply, /No exits/i);
  assert.equal((await ask(lobby, 'GOALS')).reply, mystery.objectives[0].text);
  let gmCalls = 0;
  const direct: GameMaster = {
    async converse() {
      gmCalls++;
      return 'No action requested.';
    },
    writeHint: offline.writeHint,
  };
  const help = await ask(lobby, 'HELP', direct);
  assert.match(help.reply, /HINT/i);
  assert.deepEqual(help.state, lobby);
  const first = await ask(lobby, 'HINT', direct);
  assert.equal(gmCalls, 0);
  assert.equal(first.reply, nudge);
  assert.equal(first.event, undefined);
  assert.equal(first.state.hintOffer, undefined);
  assert.doesNotMatch((await ask(first.state, 'HINT SOLUTION')).reply, /Give the badge/);
  const second = await ask(first.state, 'hint', direct);
  assert.ok(second.reply.includes(clue));
  assert.match(second.reply, /HINT SOLUTION/);
  assert.equal(second.state.hintOffer, 'lobby');
  const offered: GameState = JSON.parse(JSON.stringify(second.state));

  const indirect = { ...operations({ kind: 'hint' }), writeHint: offline.writeHint };
  assert.equal((await ask(lobby, 'I’m stuck on a puzzle', indirect)).reply, nudge);
  for (const text of ['HINT SOLUTION?', 'hint solution please', 'yes', 'tell me “hint solution”', 'I say hint', '“hint”']) {
    const turn = await ask(offered, text, direct);
    assert.deepEqual(turn.state.advice, offered.advice);
    assert.doesNotMatch(turn.reply, /Give the badge/);
  }
  await assert.rejects(
    ask(offered, 'yes', {
      async converse(_input, perform) {
        perform({ kind: 'hint', confirm: true });
        return '';
      },
      writeHint: offline.writeHint,
    }),
    /invalid interpretation/,
  );

  const declined = await ask(offered, 'HINT CANCEL');
  const acted = await ask(offered, 'take badge', operations(op('take', 'badge')));
  const questioned = await ask(offered, 'What does the room look like?', direct);
  for (const stale of [declined.state, acted.state, questioned.state, { ...offered, location: 'archive' }])
    assert.doesNotMatch((await ask(stale, 'HINT SOLUTION')).reply, /Give the badge/);

  const confirmed = await ask(offered, 'hint solution');
  assert.equal(confirmed.reply, solution);
  assert.equal(confirmed.event, undefined);
  assert.equal(confirmed.state.hintOffer, undefined);
  assert.deepEqual(confirmed.state.positions, lobby.positions);
  assert.deepEqual(confirmed.state.clues, lobby.clues);
  assert.doesNotMatch(JSON.stringify(briefing(mystery, confirmed.state)), /Compare the circled log entry|secret recording number/);
  assert.ok((await ask(confirmed.state, 'journal')).reply.includes(solution));
  assert.doesNotMatch((await ask(offered, 'journal')).reply, /Give the badge/);
});

test('the private writer sees public discoveries, eligible outlines and prior help after travel', async () => {
  const received: HintInput[] = [];
  const gm: GameMaster = {
    ...operations({ kind: 'hint' }),
    async writeHint(input) {
      received.push(input);
      const text = input.scene.location === 'Lobby' ? nudge : 'Compare your evidence.';
      return { kind: 'nudge', text };
    },
  };
  const first = await ask(lobby, 'HINT', gm);
  const inside = await enter(first.state);
  const read = await ask(inside, 'inspect log', operations(op('examine', 'log')));
  const ordinary = briefing(mystery, read.state);
  assert.doesNotMatch(JSON.stringify(ordinary), /gmSolution|secret recording number|Give the badge/);
  const helped = await ask(read.state, 'What am I missing about the recording?', gm);
  const listened = await ask(helped.state, 'listen', operations(op('listen', 'recorder')));
  await ask(listened.state, 'HINT', gm);
  assert.equal(received.length, 3);
  assert.deepEqual(received[0].solutions, [{ objective: mystery.objectives[0].text, steps: solutionSteps }]);
  assert.deepEqual(received[0].discoveries, []);
  assert.equal(received[1].scene.location, 'Archive');
  assert.equal(received[1].question, 'What am I missing about the recording?');
  assert.deepEqual(received[1].solutions.map(({ steps }) => steps), [solutionSteps, bonusSteps]);
  assert.deepEqual(received[1].discoveries, ['Key 17 entered at 00:15.']);
  assert.deepEqual(received[1].previous, [{ level: 'nudge', text: nudge }]);
  assert.deepEqual(received[2].solutions.map(({ steps }) => steps), [solutionSteps]);
  assert.deepEqual(received[2].discoveries, ['Key 17 entered at 00:15.', 'The clerk says she alone carries key 17.']);

  const journal = await ask(listened.state, 'journal');
  assert.match(journal.reply, /Discoveries.*Key 17 entered.*clerk says.*Hints.*Check your credentials.*Compare your evidence/s);
  assert.doesNotMatch(journal.reply, /secret recording number|Give the badge/);
  assert.match((await ask(await enter(), 'journal')).reply, /empty/i);
});

test('changing problems can return a nudge and withdraw an old offer', async () => {
  const first = await ask(lobby, 'HINT');
  const second = await ask(first.state, 'HINT');
  assert.equal(second.state.hintOffer, 'lobby');
  const switched = await ask(second.state, 'Can I have a hint about the recording instead?', {
    ...operations({ kind: 'hint' }),
    async writeHint({ question, previous }) {
      assert.match(question, /recording/);
      assert.deepEqual(previous.map(({ text }) => text), [nudge, clue]);
      return { kind: 'nudge', text: 'Think about what the tape can prove.' };
    },
  });
  assert.equal(switched.state.advice.at(-1)?.level, 'nudge');
  assert.equal(switched.state.hintOffer, undefined);
  assert.doesNotMatch((await ask(switched.state, 'HINT SOLUTION')).reply, /Give the badge/);
});

test('a hint requested after an action in the same order opens no private request', async () => {
  let calls = 0;
  const result = await ask(lobby, 'Take the badge and then help me', {
    async converse(_input, perform) {
      perform(op('take', 'badge'));
      try {
        perform({ kind: 'hint' });
      } catch {
        return '';
      }
      return '';
    },
    async writeHint() {
      calls++;
      return { kind: 'nudge', text: nudge };
    },
  });
  assert.equal(calls, 0);
  assert.equal(result.state.positions.badge.kind, 'held');
  assert.deepEqual(result.state.advice, []);
});

test('no writer, no outline, writer failure and clarification do not deliver a hint', async () => {
  const noOutline = structuredClone(mystery);
  for (const objective of noOutline.objectives) delete objective.gmSolution;
  const clarify = 'Which puzzle are you working on?';
  const clarification = await ask(lobby, 'HINT', {
    async writeHint() { return { kind: 'clarification', text: clarify }; },
  });
  assert.equal(clarification.reply, clarify);
  assert.equal(clarification.event, undefined);
  assert.deepEqual(clarification.state, lobby);
  await assert.rejects(ask(lobby, 'HINT', {
    async writeHint() { throw new Error('offline writer failure'); },
  }), /offline writer failure/);
  const absent = await ask(lobby, 'HINT', {});
  let calls = 0;
  const ineligible = await play(noOutline, initialState(noOutline), 'HINT', {
    async writeHint() { calls++; return { kind: 'nudge', text: nudge }; },
  });
  assert.equal(calls, 0);
  for (const result of [absent, ineligible]) {
    assert.deepEqual(result.state.advice, []);
    assert.equal(result.state.hintOffer, undefined);
    assert.equal(result.event, undefined);
    assert.doesNotMatch(result.reply, /offline writer failure|Check your credentials/);
  }
});

test('the hint journal is bounded and the writer sees only the last four entries', async () => {
  const previous = Array.from({ length: 24 }, (_, index) => ({ text: 'Public hint ' + index, level: 'nudge' as const }));
  const result = await ask({ ...lobby, advice: previous }, 'HINT', {
    async writeHint(input) {
      assert.deepEqual(input.previous, previous.slice(-4));
      return { kind: 'nudge', text: 'A newer nudge.' };
    },
  });
  assert.deepEqual(result.state.advice, [...previous.slice(1), { level: 'nudge', text: 'A newer nudge.' }]);
  assert.equal(previous.length, 24);
});

test('information and declining the solution leave numbered actions intact', async () => {
  const { state: pending } = await ask(lobby, 'take badge or inspect reader', operations({ kind: 'clarify', options: [op('take', 'badge'), op('examine', 'reader')] }));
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

test('invalid solution outlines and retired root hints identify the author field', () => {
  for (const gmSolution of [null, 'Do this.', [], [' '], [5], ['x'.repeat(301)], Array(17).fill('Look.')]) {
    const draft = structuredClone(mystery);
    Object.assign(draft.objectives[0], { gmSolution });
    assert.throws(() => initialState(draft), /objectives.*\.gmSolution/);
  }
  assert.throws(() => initialState(Object.assign(structuredClone(mystery), { hints: [] })), /hints.*unknown field/);
});
