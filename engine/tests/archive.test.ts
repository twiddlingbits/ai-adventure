import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, scene, scriptedGM, type Adventure, type GameState } from '../index.ts';

// Private test for two ways of acquiring independent evidence.
const archive: Adventure = {
  formatVersion: 2,
  contentVersion: 1,
  id: 'archive',
  mode: 'Classic',
  title: 'The Midnight Shift',
  premise: 'The clerk denies entering the archive after midnight. Test her alibi.',
  voice: 'Brief and procedural.',
  startRoom: 'lobby',
  counters: [],
  objectives: { start: 'Check the clerk’s alibi', when: [], won: 'Charge filed' },
  rooms: [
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
          if: [{ inside: 'badge', container: 'reader' }],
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
    { id: 'badge', name: 'Badge', aliases: [], room: 'lobby', portable: true, examination: 'A visitor pass.' },
    { id: 'reader', name: 'Reader', aliases: [], room: 'lobby', examination: 'A badge slot.' },
    {
      id: 'log',
      name: 'Log',
      aliases: [],
      room: 'archive',
      examination: 'A hand has circled one entry.',
      clue: 'Key 17 entered at 00:15.',
    },
    { id: 'recorder', name: 'Recorder', aliases: [], room: 'archive', examination: 'The tape is rewound.' },
    { id: 'desk', name: 'Desk', aliases: [], room: 'archive', examination: 'A stack of blank forms.' },
  ],
  interactions: [
    {
      id: 'give',
      label: 'give badge',
      meaning: 'Hand over a pass.',
      aliases: ['give'],
      target: 'reader',
      requires: [],
      effect: {
        type: 'store',
        item: 'badge',
        implicit: [],
        missing: 'You need a pass.',
        rejected: 'Wrong pass.',
        success: 'The reader swallows the badge. The north door opens.',
      },
    },
    {
      id: 'listen',
      label: 'listen',
      meaning: 'Play the recording.',
      aliases: ['listen'],
      target: 'recorder',
      requires: [],
      effect: { type: 'discover', clue: 'The clerk says she alone carries key 17.' },
    },
    {
      id: 'accuse',
      label: 'accuse the clerk',
      meaning: 'File a charge.',
      aliases: ['accuse'],
      target: 'desk',
      requires: [
        { if: { known: 'log' }, otherwise: 'The form needs a time.' },
        { if: { known: 'action:listen' }, otherwise: 'The form needs a name.' },
      ],
      effect: { type: 'finish', ending: 'You file the charge with both pieces of evidence.' },
    },
  ],
};
const move = (s: GameState, text: string) => play(archive, s, text, scriptedGM);

test('the archive needs a badge for entry and two independent discoveries to file a charge', async () => {
  const start = initialState(archive);
  assert.deepEqual(scene(archive, start).exits, []);
  assert.equal((await move(start, 'give badge')).state.room, 'lobby');
  const held = (await move(start, 'take badge')).state;
  assert.equal((await move(held, 'north')).state.room, 'lobby');
  const paid = (await move(held, 'give badge to reader')).state;
  assert.deepEqual(paid.positions.badge, { kind: 'inside', container: 'reader' });
  const inside = (await move(paid, 'north')).state;
  assert.equal(inside.room, 'archive');
  assert.doesNotMatch(JSON.stringify(briefing(archive, inside)), /00:15|key 17|action:listen/i);
  assert.equal((await move(inside, 'accuse')).state.won, false);
  for (const [first, second] of [
    ['inspect log', 'listen'],
    ['listen', 'inspect log'],
  ]) {
    const one = (await move(inside, first)).state;
    const repeated = (await move(one, first)).state;
    assert.deepEqual(repeated.clues, one.clues);
    assert.equal((await move(repeated, 'accuse')).event?.outcome, 'blocked');
    const both = (await move(one, second)).state;
    assert.deepEqual([...both.clues].sort(), ['action:listen', 'log']);
    assert.equal((await move(both, 'accuse')).state.won, true);
    assert.equal((await move(one, 'accuse')).state.won, false);
  }
});

test('known accepts only genuine discoveries, even with matching object and interaction IDs', () => {
  for (const known of ['recorder', 'listen', 'action:log', 'action:give', 'action:missing']) {
    const story = structuredClone(archive);
    story.interactions[2].requires[0].if = { known };
    assert.throws(() => initialState(story), /accuse.requires.*known/);
  }
  const story = structuredClone(archive);
  story.interactions[1].id = 'log';
  story.interactions[2].requires[1].if = { known: 'action:log' };
  const s = { ...initialState(story), room: 'archive', visits: { archive: 1 } };
  const available = (clues: string[]) =>
    briefing(story, { ...s, clues }).actions.find((a) => a.id === 'accuse')!.available;
  assert.equal(available(['log']), false);
  assert.equal(available(['action:log']), false);
  assert.equal(available(['log', 'action:log']), true);
});
