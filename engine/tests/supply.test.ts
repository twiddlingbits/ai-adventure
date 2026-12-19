import assert from 'node:assert/strict';
import test from 'node:test';
import {
  initialState,
  play,
  scene,
  briefing,
  scriptedGM,
  type GameState,
  type Adventure,
  type NarrationInput,
} from '../index.ts';
import type { Interaction } from '../format/adventure.ts';

function action(id: string, target: string, label: string, effect: Interaction['effect'], cost?: 0 | 1): Interaction {
  return { id, target, label, meaning: label, aliases: [label], requires: [], effect, cost };
}

const low = 'Three pulses left on the meter.';
const flat = 'The scanner needs recharging.';
const depot: Adventure = {
  id: 'depot',
  formatVersion: 3,
  contentVersion: 1,
  mode: 'Classic',
  title: 'Parcel depot',
  premise: 'Find a lost package in the sorting tunnels.',
  voice: 'Concise.',
  startingLocation: 'dock',
  counters: [],
  objectives: { start: 'Read the shipping code', when: [], won: 'Delivered' },
  locations: ['dock', 'aisle', 'bay'].map((id, i, locations) => ({
    id,
    name: id,
    description: 'The ' + id + ' has a yellow stripe.',
    dark: i ? 'The ' + id + ' is pitch dark.' : undefined,
    details: [],
    routes: [
      ...(i > 0 ? [{ id: 'west', label: 'West', aliases: ['west'], to: locations[i - 1] }] : []),
      ...(i < 2 ? [{ id: 'east', label: 'East', aliases: ['east'], to: locations[i + 1] }] : []),
    ],
  })),
  objects: [
    {
      id: 'scanner',
      name: 'UV scanner',
      aliases: ['scanner'],
      startingLocation: 'dock',
      portable: true,
      switch: false,
      light: [{ switched: 'scanner' }],
      examination: 'A rubber power key.',
      touch: 'You find the key.',
      inventory: [{ if: [{ switched: 'scanner' }], text: 'on' }, { text: 'off' }],
      supply: {
        start: 8,
        capacity: 8,
        label: 'charge',
        locations: ['aisle', 'bay'],
        warnings: [
          { at: 3, text: low, interrupt: true },
          { at: 1, text: 'One pulse left.', interrupt: true },
        ],
        empty: flat,
      },
    },
    { id: 'socket', name: 'Socket', aliases: [], startingLocation: 'dock', examination: 'A charging point.' },
    {
      id: 'pack',
      name: 'Pack',
      aliases: [],
      startingLocation: 'aisle',
      portable: true,
      switch: false,
      examination: 'A disposable cell.',
      touch: 'A spare pack.',
      inventory: [{ if: [{ switched: 'pack' }], text: 'spent' }, { text: '3 pulses' }],
    },
    {
      id: 'radio',
      name: 'Radio',
      startingLocation: 'aisle',
      aliases: [],
      switch: false,
      examination: 'A red button.',
      touch: 'The red button.',
    },
  ],
  interactions: [
    action('on', 'scanner', 'start scanner', { type: 'switch', value: true, success: 'The beam shines.' }),
    action('off', 'scanner', 'stop scanner', { type: 'switch', value: false, success: 'The beam fades.' }),
    action('recharge', 'socket', 'recharge', { type: 'refill', device: 'scanner', success: 'Charged.' }),
    {
      ...action('spare', 'pack', 'use pack', {
        type: 'refill',
        device: 'scanner',
        amount: 3,
        once: true,
        success: 'You plug in the cell.',
      }),
      requires: [{ if: { held: 'pack' }, otherwise: 'Take the pack first.' }],
    },
    action('readcode', 'radio', 'decode', { type: 'discover', literal: 'Parcel number 9.' }),
    action('contact', 'radio', 'call', { type: 'discover', observation: 'The parcel is red.' }, 1),
    action(
      'signal',
      'radio',
      'tap',
      {
        type: 'switch',
        value: true,
        success: 'Signal sent.',
        sequence: { beats: ['short'], wrong: 'No answer.', unclear: 'What duration?' },
      },
      1,
    ),
    action('reset', 'radio', 'reset', { type: 'switch', value: false, success: 'Reset.' }, 0),
  ],
  hints: [
    {
      id: 'receiver',
      topic: 'Signal',
      location: 'aisle',
      attempt: 'signal',
      nudge: 'Try the radio.',
      clue: 'Tap the button.',
      solution: 'Tap once briefly.',
    },
  ],
};
const step = (state: GameState, text: string) => play(depot, state, text, scriptedGM);
async function run(commands: string[], state = initialState(depot)) {
  for (const command of commands) state = (await step(state, command)).state;
  return state;
}
const on = ['take scanner', 'start scanner'];
const aisle = [...on, 'east'];
const restore = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
const charge = (s: GameState) => s.supplies.scanner;

test('the device uses the arrival room, start switch and actual outcome of each step', async () => {
  const start = await run([...on, 'wait', 'look']);
  assert.equal(charge(start), 8);
  const here = await run(['east'], start);
  assert.deepEqual(scene(depot, here).inventory, ['UV scanner (on, 7/8 charge)']);
  assert.match((await step(here, 'examine scanner')).reply, /7\/8 charge/);
  assert.match(briefing(depot, here).objects.find((o) => o.id === 'scanner')!.status!, /7\/8 charge/);
  const free = await run(
    [
      'look',
      'read radio',
      'decode',
      'where am I?',
      'could I call?',
      'help',
      'journal',
      'hint',
      'tap',
      'take scanner',
      'take radio',
      'use pack',
      'start scanner',
      'nothing',
    ],
    here,
  );
  assert.equal(charge(free), 7);
  assert.deepEqual(free.clues, ['action:readcode']);
  const active = await run(['tap short', 'reset', 'stop scanner'], free);
  assert.equal(charge(active), 5);
  assert.equal(active.switches.scanner, false);
  assert.equal(charge(await run(['wait', 'start scanner', 'west'], active)), 5);
  const cutoff = await step(here, 'stop scanner and start scanner');
  assert.equal(cutoff.state.switches.scanner, false);
  assert.match(cutoff.reply, /pitch dark/);
  assert.doesNotMatch(cutoff.reply, /haven't tried/);
});

test('a failed performance or repeated call spends charge, preserves undo evidence and interrupts only at a threshold', async () => {
  const four = await run([...aisle, 'call', 'call', 'tap long']);
  assert.equal(charge(four), 4);
  assert.equal(four.attempts?.count, 1);
  const failed = await step(four, 'tap long');
  assert.equal(failed.event!.outcome, 'blocked');
  assert.equal(failed.event!.meaningful, true);
  assert.equal(failed.state.attempts?.count, 2);
  assert.equal(charge(failed.state), 3);
  assert.equal(failed.reply.split(low).length, 2);
  assert.equal(restore(four).attempts?.count, 1);
  assert.equal(charge(restore(four)), 4);
  const repeated = await step(four, 'call and wait');
  assert.equal(repeated.event!.meaningful, true);
  assert.deepEqual(repeated.state.clues, four.clues);
  assert.match(repeated.reply, /parcel is red.*Three pulses/i);
  assert.equal(charge(repeated.state), 3);
  assert.equal(charge((await step(repeated.state, 'wait and wait and wait')).state), 1);
  const prior = await run([...aisle, 'wait', 'wait', 'wait']);
  for (const timeout of [false, true]) {
    const turn = await play(depot, prior, 'call and take pack', {
      ...scriptedGM,
      presentation: 'world',
      async narrate(input) {
        if (timeout) throw new Error('timeout');
        return { outcome: input.outcome, line: input.steps![0].discovery!.observation + ' ' + low };
      },
    });
    assert.equal(turn.reply.split(low).length, 2);
    assert.match(turn.reply, /parcel is red/i);
    assert.equal(turn.state.positions.pack.kind, 'initial');
    assert.deepEqual(briefing(depot, turn.state).knownClues, ['The parcel is red.']);
  }
});

test('travel on the final unit succeeds and projects only the dark arrival', async () => {
  const one = await run([...aisle, ...Array(6).fill('wait')]);
  let seen: NarrationInput | undefined;
  const arrival = await play(depot, one, 'east and west', {
    ...scriptedGM,
    presentation: 'world',
    async narrate(input) {
      seen = input;
      throw new Error('offline');
    },
  });
  assert.equal(arrival.state.location, 'bay');
  assert.equal(charge(arrival.state), 0);
  assert.equal(arrival.state.switches.scanner, false);
  assert.match(arrival.reply, /bay is pitch dark.*needs recharging/);
  assert.deepEqual(seen!.unattempted, ['west']);
  assert.doesNotMatch(JSON.stringify(seen), /yellow stripe/);
  assert.deepEqual(seen!.briefing.scene.inventory, ['UV scanner (off, 0/8 charge)']);
  assert.equal((await step(arrival.state, 'start scanner')).reply, flat);
  assert.equal((await run(['west', 'west'], arrival.state)).location, 'dock');
});

test('a spent pack cannot refill twice, and refill is capped before an active step consumes power', async () => {
  const loaded = await run([...aisle, 'take pack']);
  assert.equal(charge(loaded), 6);
  for (const text of ['use pack as a weapon', 'use pack with water', 'use pack on the radio'])
    assert.deepEqual((await step(loaded, text)).state, loaded, text);
  const topped = await step(loaded, 'use pack');
  assert.equal(charge(topped.state), 7);
  assert.deepEqual(scene(depot, topped.state).inventory, ['UV scanner (on, 7/8 charge)', 'Pack (spent)']);
  const retaken = await run(['drop pack', 'take pack'], restore(topped.state));
  const spent = await step(retaken, 'use pack');
  assert.equal(spent.event!.outcome, 'blocked');
  assert.equal(charge(spent.state), charge(retaken));
  const full = await run(['west', 'recharge'], loaded);
  const refusal = await step(full, 'use pack');
  assert.match(refusal.reply, /already full/);
  assert.equal(refusal.state.switches.pack, false);
  const flatBattery = await run(Array(6).fill('wait'), loaded);
  const recovery = await run(['use pack'], restore(flatBattery));
  assert.equal(charge(recovery), 3);
  assert.equal(recovery.switches.scanner, false);
  assert.equal(charge(await run(['start scanner'], recovery)), 3);
  assert.equal(charge(await run(['west', 'recharge', 'east', 'west', 'recharge'], recovery)), 8);
});

test('a distant device drains silently only while both locations are in scope', async () => {
  const start = await run([...aisle, 'east', 'west', 'drop scanner']);
  assert.equal(charge(start), 4);
  const away = await step(start, 'east');
  assert.equal(charge(away.state), 3);
  assert.doesNotMatch(away.reply, /pulses|scanner|haven't tried/i);
  assert.deepEqual((await step(away.state, 'use pack')).state, away.state);
  const expired = await step(away.state, 'wait and wait and wait');
  assert.equal(charge(expired.state), 0);
  assert.doesNotMatch(expired.reply, /pulse|scanner|haven't tried|recharging/i);
  const returned = await run(['west', 'take scanner'], expired.state);
  assert.equal(returned.switches.scanner, false);
  assert.match(scene(depot, returned).inventory[0], /0\/8/);
  const out = await run([...aisle, 'take pack', 'west', 'drop scanner', 'east', 'wait']);
  assert.equal(charge(out), 6);
  const missing = await step(out, 'use pack');
  assert.match(missing.reply, /reach/);
  assert.equal(missing.state.switches.pack, false);
});

test('definition errors identify bad supplies, warning amounts, sources and costs', () => {
  const invalid: [(game: Adventure) => void, RegExp][] = [
    [(a) => Object.assign(a.objects[0].supply!.warnings[0], { interrupt: 'false' }), /warnings.*interrupt/],
    [(a) => Object.assign(a.objects[0].supply!, { empty: { text: flat, interrupt: 1 } }), /empty.interrupt/],
    [
      (a) => {
        delete a.objects[0].switch;
      },
      /scanner.supply.*switch/,
    ],
    [
      (a) => {
        a.objects[0].supply!.start = 9;
      },
      /scanner.supply.start/,
    ],
    [
      (a) => {
        a.objects[0].supply!.capacity = 1.5;
      },
      /scanner.supply.capacity/,
    ],
    [
      (a) => {
        a.objects[0].supply!.locations = ['outside'];
      },
      /scanner.supply.locations/,
    ],
    [
      (a) => {
        a.objects[0].supply!.warnings[0].at = 1;
      },
      /warnings.*at/,
    ],
    [
      (a) => {
        a.objects[0].supply!.warnings[0].at = 0;
      },
      /warnings.*at/,
    ],
    [
      (a) => {
        a.objects[0].supply!.warnings[0].at = 8;
      },
      /warnings.*at/,
    ],
    [
      (a) => {
        a.objects[0].supply!.start = 0;
        a.objects[0].switch = true;
      },
      /scanner.supply.start/,
    ],
    [(a) => Object.assign(a.interactions[2].effect, { device: 'radio' }), /recharge.effect.device/],
    [(a) => Object.assign(a.interactions[2].effect, { device: 'missing' }), /recharge.effect.device/],
    [(a) => Object.assign(a.interactions[3].effect, { amount: 9 }), /spare.effect.amount/],
    [(a) => Object.assign(a.interactions[3], { cost: -1 }), /spare.cost/],
    [(a) => Object.assign(a.objects[2], { supply: a.objects[0].supply }), /spare.target.*no supply/],
    [(a) => Object.assign(a.interactions[1], { target: 'pack' }), /spare.target.*toggle/],
    [(a) => Object.assign(a.interactions[2], { target: 'pack' }), /spare.target.*reusable/],
    [
      (a) => {
        a.objects[2].switch = true;
      },
      /spare.target/,
    ],
  ];
  for (const [edit, expected] of invalid) {
    const game = structuredClone(depot);
    edit(game);
    assert.throws(() => initialState(game), expected);
  }
});
