import assert from 'node:assert/strict';
import test from 'node:test';
import {
  initialState,
  play,
  resolveProposal,
  scene,
  briefing,
  type GameState,
  type Adventure,
  type Evidence,
} from '../index.ts';
import { action as op, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';
import type { Interaction } from '../format/adventure.ts';

function action(
  verb: string, targetId: string, label: string, effect: Interaction['effect'],
  options: Pick<Interaction, 'onSuccess' | 'blockers' | 'parameters'> = {},
): Interaction {
  return { verb, targetId, gmActionMeaning: label, aliases: [label], blockers: [], effect, ...options };
}

const low = 'Three pulses left on the meter.';
const flat = 'The scanner needs recharging.';
const reachScanner = { if: { notReachable: 'scanner' }, text: "You can't reach the scanner." };
const fullScanner = { if: { 'scanner.charge': { '==': 'max' as const } }, text: 'The UV scanner is already full.' };
const depot: Adventure = {
  id: 'depot',
  formatVersion: 24,
  contentVersion: 1,
  mode: 'Classic',
  title: 'Parcel depot',
  premise: 'Find a lost package in the sorting tunnels.',
  gmVoice: 'Concise.',
  startingLocation: 'dock',
  objectives: [{ id: 'parcel', text: 'Read the shipping code', won: 'Delivered',
    gmSolution: ['Tap the radio button once briefly, then decode the reply.'] }],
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
      properties: { on: false, charge: { initial: 8, max: 8, label: 'charge' } },
      givesLightIf: [{ 'scanner.on': true }],
      examination: 'A rubber power key.',
      touch: 'You find the key.',
      inventoryDescription: [{ if: [{ 'scanner.on': true }], text: 'on' }, { text: 'off' }],
      onTurnStepEnd: [{
        if: [{ 'scanner.on': true }, { anyOf: [{ at: 'aisle' }, { at: 'bay' }] }],
        effect: { type: 'decrement', property: 'charge' },
      }],
      onPropertyChange: [
        { if: { 'scanner.charge': { becomes: 3 } }, text: low, interrupt: true },
        { if: { 'scanner.charge': { becomes: 1 } }, text: 'One pulse left.', interrupt: true },
        { if: { 'scanner.charge': { becomes: 0 } }, text: flat, effect: { type: 'set', property: 'on', value: false } },
      ],
    },
    { id: 'socket', name: 'Socket', aliases: [], startingLocation: 'dock', examination: 'A charging point.' },
    {
      id: 'pack',
      name: 'Pack',
      aliases: [],
      startingLocation: 'aisle',
      portable: true,
      properties: { spent: false },
      examination: 'A disposable cell.',
      touch: 'A spare pack.',
      inventoryDescription: [{ if: [{ 'pack.spent': true }], text: 'spent' }, { text: '3 pulses' }],
    },
    {
      id: 'radio',
      name: 'Radio',
      startingLocation: 'aisle',
      aliases: [],
      properties: { sent: false },
      examination: 'A red button.',
      touch: 'The red button.',
    },
  ],
  interactions: [
    action('on', 'scanner', 'start scanner', { type: 'set', property: 'on', value: true }, {
      onSuccess: 'The beam shines.',
      blockers: [{ if: { 'scanner.charge': 0 }, text: flat }],
    }),
    action('off', 'scanner', 'stop scanner', { type: 'set', property: 'on', value: false }, { onSuccess: 'The beam fades.' }),
    action('recharge', 'socket', 'recharge', { type: 'increment', property: 'scanner.charge', amount: 'max' }, {
      onSuccess: 'Charged.',
      blockers: [reachScanner, fullScanner],
    }),
    {
      verb: 'spare', targetId: 'pack', gmActionMeaning: 'Use the spare cell.',
      aliases: ['use pack'],
      blockers: [
        { if: { notCarrying: 'pack' }, text: 'Take the pack first.' },
        reachScanner,
        { if: { 'pack.spent': true }, text: 'The pack is empty.' },
        fullScanner,
      ],
      effects: [
        { type: 'increment', property: 'scanner.charge', amount: 3 },
        { type: 'set', property: 'spent', value: true },
      ],
      onSuccess: 'You plug in the cell.',
    },
    action('readcode', 'radio', 'decode', { type: 'discover', verbatim: true, text: 'Parcel number 9.' }),
    action('contact', 'radio', 'call', { type: 'discover', text: 'The parcel is red.' }),
    action(
      'signal',
      'radio',
      'tap',
      {
        type: 'set',
        property: 'sent',
        value: true,
      },
      {
        parameters: {
          beats: { type: 'array', items: { type: 'string', enum: ['short', 'long'] },
            required: true, missing: 'What duration?' },
        },
        blockers: [{ if: { 'parameters.beats': { '!=': ['short'] } }, text: 'No answer.' }],
        onSuccess: 'Signal sent.',
      },
    ),
    action('reset', 'radio', 'reset', { type: 'set', property: 'sent', value: false }, { onSuccess: 'Reset.' }),
  ],
};
const step = (state: GameState, text: TestTurn) => playTurn(depot, state, text);
async function run(commands: TestTurn[], state = initialState(depot)) {
  for (const command of commands) state = (await step(state, command)).state;
  return state;
}
const on = [fixtureTurn('take scanner', op('take', 'scanner')), fixtureTurn('start scanner', op('on', 'scanner'))];
const aisle = [...on, 'east'];
const wait = fixtureTurn('wait', op('wait'));
const restore = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
const charge = (s: GameState) => s.properties['scanner.charge'];

test('player observations and refusals tick in scope while questions, lookups and clarification do not', async () => {
  const start = await run([...on, fixtureTurn('wait', op("wait")), fixtureTurn('look', op("look"))]);
  assert.equal(charge(start), 8);
  const entered = await step(start, 'east');
  assert.equal(entered.state.location, 'aisle');
  assert.equal(charge(entered.state), 8);
  assert.deepEqual(scene(depot, entered.state).inventory, ['UV scanner (on, 8/8 charge)']);
  const here = (await step(entered.state, wait)).state;
  assert.deepEqual(scene(depot, here).inventory, ['UV scanner (on, 7/8 charge)']);
  assert.match(briefing(depot, here).objects.find((o) => o.id === 'scanner')!.status!, /7\/8 charge/);
  const inspected: Evidence[] = [];
  const question = await play(depot, here, 'What is the charge?', {
    async converse(_input, perform) {
      inspected.push(perform({ kind: 'inspect', subject: 'inventory', target: 'scanner' }));
      return 'Seven pulses remain.';
    },
  });
  assert.deepEqual(question.state, here);
  assert.match(inspected[0].read?.items[0].status ?? '', /7\/8 charge/);
  const examined = await step(here, fixtureTurn('examine scanner', op('examine', 'scanner')));
  assert.equal(charge(examined.state), 6);
  assert.match(examined.reply, /6\/8 charge/);
  assert.doesNotMatch(examined.reply, /7\/8 charge/);
  const hinted = await play(depot, here, 'hint', {
    async writeHint({ level }) {
      assert.equal(level, 'nudge');
      return { kind: 'nudge', text: 'Try the radio.' };
    },
  });
  assert.equal(hinted.reply, 'Try the radio.');
  assert.equal(hinted.event, undefined);
  assert.equal(charge(hinted.state), charge(here));
  assert.deepEqual(hinted.state.clues, here.clues);
  const free = await run(
    [
      'where am I?',
      'could I call?',
      'help',
      'journal',
      'hint',
      fixtureTurn('tap', op("signal", "radio")),
      'nothing',
    ],
    hinted.state,
  );
  assert.equal(charge(free), 7);
  const observed = await run([
    fixtureTurn('look', op('look')),
    fixtureTurn('examine radio', op('examine', 'radio')),
    fixtureTurn('decode', op('readcode', 'radio')),
  ], free);
  assert.equal(charge(observed), 4);
  assert.deepEqual(observed.clues, ['action:readcode']);
  for (const [verb, target] of [['take', 'scanner'], ['take', 'radio'], ['spare', 'pack'], ['on', 'scanner']]) {
    const turn = await step(free, fixtureTurn(verb + ' ' + target, op(verb, target)));
    assert.equal(charge(turn.state), 6, verb + ' ' + target);
  }
  const active = await run([fixtureTurn('tap short', op("signal", "radio", { parameters: { beats: ['short'] } })), fixtureTurn('reset', op("reset", "radio")), fixtureTurn('stop scanner', op("off", "scanner"))], free);
  assert.equal(charge(active), 5);
  assert.equal(active.properties['scanner.on'], false);
  const relit = await run([wait, fixtureTurn('start scanner', op('on', 'scanner'))], active);
  assert.equal(charge(relit), 4);
  const departed = await step(relit, 'west');
  assert.equal(departed.state.location, 'dock');
  assert.equal(charge(departed.state), 3);
  assert.equal(departed.reply.split(low).length, 2);
  assert.deepEqual(scene(depot, departed.state).inventory, ['UV scanner (on, 3/8 charge)']);
  const cutoff = await step(here, fixtureTurn('stop scanner and start scanner', op("off", "scanner"), op("on", "scanner")));
  assert.equal(charge(cutoff.state), 7);
  assert.equal(cutoff.state.properties['scanner.on'], false);
  assert.match(cutoff.reply, /pitch dark/);
  assert.doesNotMatch(cutoff.reply, /haven't tried/);
});

test('a failed performance or repeated call spends charge, preserves undo evidence and interrupts only at a threshold', async () => {
  const four = await run([...aisle, wait, fixtureTurn('call', op("contact", "radio")), fixtureTurn('call', op("contact", "radio")), fixtureTurn('tap long', op("signal", "radio", { parameters: { beats: ['long'] } }))]);
  assert.equal(charge(four), 4);
  assert.equal(four.attempts?.count, 1);
  const failed = await step(four, fixtureTurn('tap long', op("signal", "radio", { parameters: { beats: ['long'] } })));
  assert.equal(failed.event!.outcome, 'blocked');
  assert.equal(failed.event!.meaningful, true);
  assert.equal(failed.state.attempts?.count, 2);
  assert.equal(charge(failed.state), 3);
  assert.equal(failed.reply.split(low).length, 2);
  assert.equal(restore(four).attempts?.count, 1);
  assert.equal(charge(restore(four)), 4);
  const repeated = await step(four, fixtureTurn('call and wait', op("contact", "radio"), op("wait")));
  assert.equal(repeated.event!.meaningful, true);
  assert.deepEqual(repeated.state.clues, four.clues);
  assert.match(repeated.reply, /parcel is red.*Three pulses/i);
  assert.equal(charge(repeated.state), 3);
  assert.equal(charge((await step(repeated.state, fixtureTurn('wait and wait and wait', op("wait"), op("wait"), op("wait")))).state), 1);
  const prior = await run([...aisle, ...Array(4).fill(wait)]);
  for (const timeout of [false, true]) {
    const turn = await play(depot, prior, 'call and take pack', {
      async converse(_input, perform) {
        const result = perform(op('contact', 'radio'));
        assert.equal(result.stop, 'interrupted');
        if (timeout) throw new Error('timeout');
        return result.result!.discovery!.observation + ' ' + low;
      },
    });
    assert.equal(turn.reply.split(low).length, 2);
    assert.match(turn.reply, /parcel is red/i);
    assert.equal(turn.state.positions.pack.kind, 'initial');
    assert.deepEqual(briefing(depot, turn.state).knownClues, ['The parcel is red.']);
  }
});

test('travel on the final unit succeeds and projects only the dark arrival', async () => {
  const one = await run([...aisle, ...Array(7).fill(wait)]);
  assert.equal(charge(one), 1);
  let seen: Evidence | undefined;
  const arrival = await play(depot, one, 'east and west', {
    async converse(_input, perform) {
      seen = perform(op('move', 'east'));
      assert.equal(seen.stop, 'interrupted');
      throw new Error('offline');
    },
  });
  assert.equal(arrival.state.location, 'bay');
  assert.equal(charge(arrival.state), 0);
  assert.equal(arrival.state.properties['scanner.on'], false);
  assert.match(arrival.reply, /bay is pitch dark.*needs recharging/);
  assert.doesNotMatch(JSON.stringify(seen), /yellow stripe/);
  assert.deepEqual(seen!.briefing.scene.inventory, ['UV scanner (off, 0/8 charge)']);
  assert.equal((await step(arrival.state, fixtureTurn('start scanner', op("on", "scanner")))).reply, flat);
  assert.equal((await run(['west', 'west'], arrival.state)).location, 'dock');

  const look = await step(one, fixtureTurn('look and head east', op('look'), op('move', 'east')));
  assert.equal(look.state.location, 'aisle');
  assert.equal(charge(look.state), 0);
  assert.equal(briefing(depot, look.state).dark, true);
  assert.match(look.reply, /aisle is pitch dark.*needs recharging/);
});

test('a spent pack cannot refill twice, and refill is capped before an active step consumes power', async () => {
  const loaded = await run([...aisle, fixtureTurn('take pack', op("take", "pack"))]);
  assert.equal(charge(loaded), 7);
  for (const text of ['use pack as a weapon', 'use pack with water', 'use pack on the radio'])
    assert.deepEqual((await step(loaded, text)).state, loaded, text);
  const wrongTarget = await step(loaded, fixtureTurn('use pack on scanner', op('spare', 'scanner')));
  assert.deepEqual(wrongTarget.state, loaded);
  const topped = await step(loaded, fixtureTurn('use pack', op("spare", "pack")));
  assert.equal(charge(topped.state), 7);
  assert.deepEqual(scene(depot, topped.state).inventory, ['UV scanner (on, 7/8 charge)', 'Pack (spent)']);
  const retaken = await run([fixtureTurn('drop pack', op("drop", "pack", {"method":"drop","destination":"here"})), fixtureTurn('take pack', op("take", "pack"))], restore(topped.state));
  const spent = await step(retaken, fixtureTurn('use pack', op("spare", "pack")));
  assert.equal(spent.event!.outcome, 'blocked');
  assert.equal(charge(spent.state), Number(charge(retaken)) - 1);
  const full = await run(['west', fixtureTurn('recharge', op("recharge", "socket"))], loaded);
  const refusal = await step(full, fixtureTurn('use pack', op("spare", "pack")));
  assert.match(refusal.reply, /already full/);
  assert.equal(refusal.state.properties['pack.spent'], false);
  const flatBattery = await run(Array(7).fill(wait), loaded);
  const recovery = await run([fixtureTurn('use pack', op("spare", "pack"))], restore(flatBattery));
  assert.equal(charge(recovery), 3);
  assert.equal(recovery.properties['scanner.on'], false);
  assert.equal(charge(await run([fixtureTurn('start scanner', op("on", "scanner"))], recovery)), 2);
  assert.equal(charge(await run(['west', fixtureTurn('recharge', op("recharge", "socket")), 'east', 'west', fixtureTurn('recharge', op("recharge", "socket"))], recovery)), 8);
});

test('a distant device drains silently based on where the player acts', async () => {
  const start = await run([...aisle, 'east', 'west', fixtureTurn('drop scanner', op("drop", "scanner", {"method":"drop","destination":"here"}))]);
  assert.equal(charge(start), 5);
  const away = await step(start, 'east');
  assert.equal(charge(away.state), 4);
  assert.doesNotMatch(away.reply, /pulses|scanner|haven't tried/i);
  assert.deepEqual((await step(away.state, 'use pack')).state, away.state);
  const expired = await step(away.state, fixtureTurn('wait four times', op('wait'), op('wait'), op('wait'), op('wait')));
  assert.equal(charge(expired.state), 0);
  assert.doesNotMatch(expired.reply, /pulse|scanner|haven't tried|recharging/i);
  const returned = await run(['west', fixtureTurn('take scanner', op("take", "scanner"))], expired.state);
  assert.equal(returned.properties['scanner.on'], false);
  assert.match(scene(depot, returned).inventory[0], /0\/8/);
  const out = await run([...aisle, fixtureTurn('take pack', op("take", "pack")), 'west', fixtureTurn('drop scanner', op("drop", "scanner", {"method":"drop","destination":"here"})), 'east', fixtureTurn('wait', op("wait"))]);
  assert.equal(charge(out), 5);
  const missing = resolveProposal(depot, out, op('spare', 'pack'));
  assert.match(missing.reply, /reach/);
  assert.equal(charge(missing.state), 4);
  assert.equal(missing.state.properties['pack.spent'], false);
});

test('definition errors identify bad gauges, reactions, arithmetic and the retired cost field', () => {
  const invalid: [(game: Adventure) => void, RegExp][] = [
    [(a) => Object.assign(a.objects[0].onPropertyChange![0], { interrupt: 'false' }), /scanner\.onPropertyChange\[0\]\.interrupt/],
    [(a) => { delete a.objects[0].onPropertyChange![0].text; }, /scanner\.onPropertyChange\[0\]/],
    [(a) => { delete a.objects[0].properties!.on; }, /scanner\.on|scanner\.properties\.on/],
    [(a) => Object.assign(a.objects[0].properties!.charge as object, { initial: 9 }), /scanner\.properties\.charge/],
    [(a) => Object.assign(a.objects[0].properties!.charge as object, { max: 1.5 }), /scanner\.properties\.charge/],
    [(a) => { a.objects[0].onTurnStepEnd![0].if = { anyOf: [{ at: 'bay' }, { at: 'outside' }] }; },
      /scanner\.onTurnStepEnd\[0\]\.if\.anyOf\[1\]\.at/],
    [(a) => Object.assign(a.objects[0].onTurnStepEnd![0], { onlyInLocations: ['bay'] }),
      /scanner\.onTurnStepEnd\[0\]\.onlyInLocations/],
    [(a) => { a.objects[0].onPropertyChange![0].if = { 'scanner.charge': { becomes: 1.5 } }; }, /scanner\.onPropertyChange\[0\]/],
    [(a) => { a.objects[0].onPropertyChange![2].if = { 'scanner.charge': { becomes: 1 } }; }, /scanner\.onPropertyChange\[2\]/],
    [(a) => Object.assign(a.objects[0].onPropertyChange![0], { if: { 'scanner.charge': { '>=': 3 } } }),
      /scanner\.onPropertyChange\[0\]\.if/],
    [(a) => { a.objects[0].properties!.charge = { initial: 8, label: 'charge' }; }, /scanner\.properties\.charge/],
    [(a) => Object.assign(a.interactions[2].effect!, { property: 'radio.sent' }), /recharge\.effect\.property/],
    [(a) => Object.assign(a.interactions[2].effect!, { property: 'missing.charge' }), /recharge\.effect\.property/],
    [(a) => Object.assign(a.interactions[3].effects![0], { amount: 0 }), /spare\.effects\[0\]\.amount/],
    [(a) => Object.assign(a.interactions[3], { cost: 0 }), /spare\.cost/],
    [(a) => Object.assign(a.interactions[3].effects![1], { property: 'scanner.charge' }),
      /spare\.effects\[1\]\.property/],
    [(a) => { a.objects[2].properties!.spent = 1; }, /pack\.spent|pack\.properties\.spent/],
    [(a) => Object.assign(a.objects[0], { supply: {} }), /scanner\.supply/],
    [(a) => Object.assign(a.interactions[2].effect!, { type: 'refill' }), /recharge\.effect\.type/],
  ];
  for (const [edit, expected] of invalid) {
    const game = structuredClone(depot);
    edit(game);
    assert.throws(() => initialState(game), expected);
  }
});
