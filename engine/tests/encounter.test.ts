import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, scene, resolveProposal, type Adventure, type Evidence, type GameState } from '../index.ts';
import { action as op, operations, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';
import type { Interaction } from '../format/adventure.ts';

const guards = {
  objectId: 'watch',
  noisy: [{ carrying: 'clock' }, { 'clock.packed': false }],
  arrival: 'You hear guards patrolling.',
  alert: 'A guard turns. One more step will get you arrested.',
  noise: 'The clock ticks. Pack it or put it down.',
  wait: 'The shifts change. You have a moment to cross.',

};
const recallNotice = 'The guards rush back to the gallery.';
const caught = 'The guards catch you. You spend the night in a cell.';
const low = 'One minute of charge left.';
const empty = 'The torch goes out.';
const sent = 'The guards run to the dock.';

function interaction(
  verb: string,
  targetId: string,
  phrase: string,
  effect: Interaction['effect'],
  onSuccess: string,
  blockers: Interaction['blockers'] = [],
): Interaction {
  return { verb, targetId, aliases: [phrase], gmActionMeaning: phrase, blockers, effect, onSuccess };
}

function museum(charge = 30): Adventure {
  const route = (id: string, to: string) => ({ id, to, label: id, aliases: [id] });
  return {
    id: 'museum',
    formatVersion: 24,
    contentVersion: 1,
    title: 'Museum',
    mode: 'Classic',
    premise: 'Steal the crown.',
    gmVoice: 'Concise.',
    startingLocation: 'entry',
    objectives: [{ id: 'crown', text: 'Reach the crown', won: 'Crown stolen' }],
    encounter: structuredClone(guards),
    endings: [{ outcome: 'lose', after: 'encounter:caught', text: caught }],
    locations: [
      { id: 'entry', routes: [route('east', 'gallery')] },
      { id: 'gallery', routes: [route('west', 'entry'), route('east', 'office'), route('north', 'dock')] },
      { id: 'dock', routes: [route('south', 'gallery')] },
      { id: 'office', routes: [route('west', 'gallery')] },
    ].map((r) => ({
      ...r,
      name: r.id,
      description: 'You are in the ' + r.id + '.',
      dark: r.id === 'entry' ? undefined : 'It is dark.',
      details: [],
    })),
    objects: [
      { id: 'watch', name: 'Guards', aliases: [], startingLocation: 'gallery', examination: 'Uniformed guards.' },
      {
        id: 'torch',
        name: 'Torch',
        aliases: [],
        portable: true,
        startingLocation: 'entry',
        examination: 'A small torch.',
        properties: { on: true, charge: { initial: charge, max: 30, label: 'charge' } },
        givesLightIf: [{ 'torch.on': true }],
        onTurnStepEnd: [{
          if: [{ 'torch.on': true }, { anyOf: [{ at: 'gallery' }, { at: 'dock' }, { at: 'office' }] }],
          effect: { type: 'decrement', property: 'charge' },
        }],
        onPropertyChange: [
          { if: { 'torch.charge': { becomes: 1 } }, text: low, interrupt: true },
          { if: { 'torch.charge': { becomes: 0 } }, text: empty, interrupt: true,
            effect: { type: 'set', property: 'on', value: false } },
        ],
      },
      { id: 'coins', name: 'Coins', aliases: ['coin'], portable: true, startingLocation: 'entry', examination: 'A handful.' },
      { id: 'case', name: 'Case', aliases: [], portable: true, startingLocation: 'entry', examination: 'Padded.' },
      { id: 'alarm', name: 'Dock alarm', aliases: ['alarm'], startingLocation: 'gallery', examination: 'Triggered by sound.' },
      {
        id: 'clock',
        name: 'Clock',
        aliases: [],
        portable: true,
        properties: { packed: false },
        startingLocation: 'dock',
        examination: 'A ticking clock.',
      },
      { id: 'crown', name: 'Crown', aliases: [], properties: { lifted: false }, startingLocation: 'office',
        onPropertyChange: [{ if: { 'crown.lifted': { becomes: true } }, text: recallNotice, interrupt: true }], examination: 'Pure gold.' },
    ],
    interactions: [
      interaction('throw', 'alarm', 'throw a coin at the alarm', { type: 'moveObject', objectId: 'watch', to: { location: 'dock' } }, sent, [
        { if: [{ notCarrying: 'coins' }], text: 'You need some coins.' },
      ]),
      interaction('whistle', 'alarm', 'whistle at the alarm', { type: 'moveObject', objectId: 'watch', to: { location: 'dock' } }, sent),
      {
        ...interaction('pack', 'clock', 'pack', { type: 'set', property: 'packed', value: true }, 'The ticking is muffled.', [
          { if: [{ notCarrying: 'case' }], text: 'You need the case.' },
        ]),
        aliases: ['pack', 'pack in the case'],
      },
      { verb: 'lift', targetId: 'crown', gmActionMeaning: 'Lift the crown.',
        effects: [{ type: 'set', property: 'lifted', value: true }, { type: 'moveObject', objectId: 'watch', to: { location: 'gallery' } }],
        onSuccess: 'You lift the crown.' },
    ],
  };
}

const step = (a: Adventure, s: GameState, text: TestTurn) => playTurn(a, s, text);
async function run(a: Adventure, ...commands: TestTurn[]) {
  let s = initialState(a);
  for (const text of commands) s = (await step(a, s, text)).state;
  return s;
}
const once = (line: string, signal: string) => assert.equal(line.split(signal).length, 2, line);

test('entry and a risky crossing interrupt orders, preserve both warnings and charge exactly once', async () => {
  const a = museum(3);
  a.objects[1].onTurnStepEnd![0].if = { 'torch.on': true };
  const start = initialState(a);
  const entry = await play(a, start, 'take torch and east and wait', {
    async converse(_input, perform) {
      perform(op('take', 'torch'));
      const entered = perform(op('move', 'east'));
      assert.equal(entered.stop, 'interrupted');
      return [guards.arrival, guards.arrival, low].join(' ');
    },
  });
  assert.equal(entry.event?.enteredDanger, true);
  assert.equal(entry.state.location, 'gallery');
  assert.equal(entry.state.properties['torch.charge'], 1);
  assert.equal(entry.state.encounter?.covered, undefined);
  assert.deepEqual(start, initialState(a));
  once(entry.reply, guards.arrival);
  once(entry.reply, low);
  assert.doesNotMatch(entry.reply, /haven't tried/);
  const blocked = await play(a, entry.state, 'east and wait', {
    async converse(_input, perform) {
      assert.equal(perform(op('move', 'east')).stop, 'interrupted');
      throw new Error('offline');
    },
  });
  assert.equal(blocked.state.location, 'gallery');
  assert.equal(blocked.state.properties['torch.charge'], 0);
  assert.equal(blocked.event?.enteredDanger, undefined);
  assert.equal(blocked.state.encounter?.stage, 'alert');
  assert.equal(entry.state.encounter?.stage, 'listening');
  once(blocked.reply, guards.alert);
  once(blocked.reply, empty);
  assert.match(blocked.reply, /It is dark/);
  assert.doesNotMatch(blocked.reply, /haven't tried/);
  const unknown = await step(a, blocked.state, fixtureTurn('go east', op("move", "east")));
  assert.equal(unknown.event?.meaningful, false);
  assert.equal(unknown.state.lost, undefined);
  assert.equal((await step(a, unknown.state, 'west')).state.location, 'entry');
});

test('look and examine spend cover, questions preserve it, and retreat resets the warning', async () => {
  const a = museum();
  const active = await run(a, fixtureTurn('take torch', op("take", "torch")), fixtureTurn('take coins', op("take", "coins")), 'east');
  const first = await step(a, active, fixtureTurn('go south', op("move")));
  assert.equal(first.event?.outcome, 'blocked');
  assert.equal(first.state.properties['torch.charge'], Number(active.properties['torch.charge']) - 1);
  const paused = await step(a, active, 'east');
  assert.equal(paused.state.encounter?.stage, 'alert');
  const wait = await step(a, paused.state, fixtureTurn('wait for a shift change', op("wait")));
  once(wait.reply, guards.wait);
  const question = await play(a, wait.state, 'What is the alarm?', {
    async converse(_input, perform) {
      assert.equal(perform({ kind: 'inspect', subject: 'scene', target: 'alarm' }).read?.items[0].id, 'alarm');
      return 'It is the dock alarm.';
    },
  });
  assert.deepEqual(question.state, wait.state);
  let covered = question.state;
  for (const text of ['inventory', 'journal', 'help']) covered = (await step(a, covered, text)).state;
  assert.equal(covered.properties['torch.charge'], wait.state.properties['torch.charge']);
  assert.equal(covered.encounter?.covered, true);
  assert.equal((await step(a, covered, 'east')).state.location, 'office');
  for (const observation of [op('look'), op('examine', 'alarm')]) {
    const seen = await step(a, covered, fixtureTurn(observation.verb, observation));
    assert.equal(seen.state.encounter?.covered, false);
    assert.equal(seen.state.properties['torch.charge'], Number(covered.properties['torch.charge']) - 1);
    once(seen.reply, guards.alert);
    assert.doesNotMatch(seen.reply, /The shifts change/);
  }
  const spent = await step(a, paused.state, fixtureTurn('wait and drop coins and east', op("wait"), op("drop", "coins", {"method":"drop","destination":"here"}), op("move", "east")));
  once(spent.reply, guards.alert);
  assert.equal(spent.state.location, 'gallery');
  assert.equal(spent.state.lost, undefined);
  assert.equal(spent.state.encounter?.covered, false);
  assert.equal(covered.encounter?.covered, true);
  const retreated = await step(a, spent.state, 'west');
  assert.equal(retreated.state.encounter?.stage, 'quiet');
  assert.equal((await step(a, retreated.state, 'east')).event?.enteredDanger, true);
  // Capture overrides a state rule that also holds at this point.
  a.endings!.unshift({ outcome: 'win', if: { at: 'gallery' }, text: 'Escaped.' });
  const lost = await step(a, spent.state, fixtureTurn('east and wait', op("move", "east"), op("wait")));
  assert.equal(lost.state.won, false);
  assert.equal(lost.state.lost, true);
  assert.equal(lost.state.location, 'gallery');
  assert.equal(lost.reply, caught);
  assert.equal(scene(a, lost.state).lost, true);
  assert.deepEqual(scene(a, lost.state).exits, []);
  for (const text of ['west', 'hint', 'wait']) {
    const frozen = await play(a, lost.state, text, {
      async converse() {
        throw new Error('ended');
      },
    });
    assert.equal(frozen.state, lost.state);
    assert.equal(frozen.event, undefined);
  }
});

test('the guards can be signalled two ways, never by ordinary transfers, a wrong aim or quoted speech', async () => {
  const a = museum();
  const throwCoin = fixtureTurn('throw a coin at the alarm', op('throw', 'alarm'));
  const noCoins = await run(a, fixtureTurn('take torch', op("take", "torch")), 'east');
  assert.match(resolveProposal(a, noCoins, op('throw', 'alarm')).reply, /need some coins/);
  const ready = await run(a, fixtureTurn('take torch', op("take", "torch")), fixtureTurn('take coins', op("take", "coins")));
  assert.deepEqual(resolveProposal(a, ready, op('throw', 'alarm')).state.encounter, ready.encounter);
  const here = (await step(a, ready, 'east')).state;
  for (const text of [
    'throw a coin',
    'throw the torch at the alarm',
    'throw coins across the room',
    'whistle',
    'say “throw a coin at the alarm”',
  ]) {
    const wrong = await step(a, here, text);
    assert.equal(wrong.state.positions.coins.kind, 'held');
    assert.deepEqual(wrong.state.encounter, here.encounter);
    const badModel = await play(a, here, text, {
      ...operations(op('throw')),
    });
    assert.deepEqual(badModel.state.encounter, here.encounter, text);
    assert.equal(badModel.state.properties['torch.charge'], here.properties['torch.charge'], text);
  }
  for (const text of [throwCoin, fixtureTurn('whistle at the alarm', op('whistle', 'alarm'))]) {
    const clear = await step(a, here, text);
    assert.equal(clear.reply, sent);
    assert.deepEqual(clear.state.positions.watch, { kind: 'placed', location: 'dock' });
    assert.equal(clear.state.positions.coins.kind, 'held');
    assert.equal((await step(a, clear.state, 'east')).state.location, 'office');
  }
  const info = JSON.stringify(briefing(a, here));
  for (const hidden of ['returnsOn', 'listening', guards.alert, caught, guards.wait])
    assert.ok(!info.includes(hidden));
});

test('a noisy acquisition interrupts, waiting cannot hide the ticking, and a case permits retreat', async () => {
  const a = museum();
  const dock = await run(a, fixtureTurn('take torch', op("take", "torch")), fixtureTurn('take case', op("take", "case")), 'east', fixtureTurn('whistle at the alarm', op("whistle", "alarm")), 'north');
  assert.equal(dock.encounter?.stage, 'listening');
  const took = await step(a, dock, fixtureTurn('take clock and south', op("take", "clock"), op("move", "south")));
  assert.equal(took.state.location, 'dock');
  once(took.reply, guards.alert);
  once(took.reply, guards.noise);
  assert.equal(took.state.location, 'dock');
  const wait = await step(a, took.state, fixtureTurn('wait', op("wait")));
  once(wait.reply, guards.noise);
  const retreat = await step(a, wait.state, 'south');
  assert.equal(retreat.state.location, 'dock');
  assert.equal(retreat.state.lost, undefined);
  once(retreat.reply, guards.noise);
  for (const text of ['pack clock without the case', 'pack clock in paper', 'pack clock by smashing it']) {
    const prose = await play(a, retreat.state, text, operations());
    assert.deepEqual(prose.state, retreat.state, text);
    const wrong = await play(a, retreat.state, text, operations(op('pack', 'clock', { description: 'another tool' })));
    assert.equal(wrong.state.properties['clock.packed'], false, text);
    assert.equal(wrong.state.properties['torch.charge'], Number(retreat.state.properties['torch.charge']) - 1, text);
  }
  assert.equal((await step(a, retreat.state, fixtureTurn('pack clock in the case', op("pack", "clock")))).state.properties['clock.packed'], true);
  assert.equal((await step(a, retreat.state, fixtureTurn('pack it in the case', op("pack", "clock")))).state.properties['clock.packed'], true);
  const packed = await step(a, retreat.state, fixtureTurn('pack clock and south', op("pack", "clock"), op("move", "south")));
  assert.equal(packed.state.location, 'gallery');
  assert.equal(packed.state.properties['clock.packed'], true);
  const office = await step(a, packed.state, 'east');
  const recall = await step(a, office.state, fixtureTurn('lift crown and west', op("lift", "crown"), op("move", "west")));
  once(recall.reply, recallNotice);
  assert.deepEqual(recall.state.positions.watch, { kind: 'placed', location: 'gallery' });
  const back = await step(a, recall.state, 'west');
  assert.equal(back.event?.enteredDanger, true);
  assert.equal(back.state.encounter?.from, 'office');
  assert.equal((await step(a, back.state, fixtureTurn('wait and west', op("wait"), op("move", "west")))).state.location, 'entry');
});

test('darkness permits dropping a noisy load. Previously explored routes still involve risk without a running device', async () => {
  const a = museum(3);
  const dark = await run(a, fixtureTurn('take torch', op("take", "torch")), 'east', fixtureTurn('whistle at the alarm', op("whistle", "alarm")), 'north', fixtureTurn('take clock', op("take", "clock")));
  assert.equal(dark.properties['torch.charge'], 0);
  assert.equal(dark.encounter?.stage, 'alert');
  const safe = await step(a, dark, fixtureTurn('drop clock and south', op("drop", "clock", {"method":"drop","destination":"here"}), op("move", "south")));
  assert.equal(safe.state.location, 'gallery');
  assert.deepEqual(safe.state.positions.clock, { kind: 'floor', location: 'dock' });
  const b = museum(2);
  const returned = await run(b, fixtureTurn('take torch', op("take", "torch")), 'east', fixtureTurn('wait', op("wait")), 'east');
  assert.equal(returned.properties['torch.charge'], 0);
  const back = await step(b, returned, 'west');
  once(back.reply, guards.arrival);
  const blocked = await step(b, back.state, 'west');
  assert.equal(blocked.event?.meaningful, true);
  once(blocked.reply, guards.alert);
  const failed = await step(b, blocked.state, 'west');
  assert.equal(failed.event?.meaningful, true);
  assert.equal(failed.state.lost, true);
});

test('an advisory arrival can continue, and the next alarm still protects the player and the safe point', async () => {
  const a = museum();
  a.encounter!.arrival = { text: guards.arrival, interrupt: false };
  const start = await run(a, fixtureTurn('take torch', op("take", "torch")));
  const receipts: Evidence[] = [];
  const turn = await play(a, start, 'east then east then east', {
    async converse(_input, perform) {
      for (const travel of [op('move', 'east'), op('move', 'east'), op('move', 'east')]) {
        const receipt = perform(travel);
        receipts.push(receipt);
        if (receipt.stop) break;
      }
      return '';
    },
  });
  assert.equal(turn.event?.enteredDanger, true);
  assert.equal(turn.state.location, 'gallery');
  assert.equal(turn.state.encounter?.stage, 'alert');
  assert.equal(turn.state.lost, undefined);
  assert.deepEqual(receipts.map(receipt => receipt.briefing.scene.inventory), ['30', '29'].map(charge => [
    `Torch (${charge}/30 charge)`,
  ]));
  assert.equal(turn.state.properties['torch.charge'], 29);
  once(turn.reply, guards.arrival);
  once(turn.reply, guards.alert);
});

test('invalid encounter references fail at load', () => {
  for (const fields of [
    { objectId: 'unknown' },
    { objectId: 'torch' },
    { home: 'unknown' },
    { distraction: 'gallery' },
    { returnsOn: 'missing' },
    { returnsOn: 'pack' },
    { noisy: [] },
    { arrival: { text: 'A rustle.', interrupt: 'yes' } },
    { noisy: [{ carrying: 'alarm' }] },
  ]) {
    const a = museum();
    Object.assign(a.encounter!, fields);
    assert.throws(() => initialState(a), /encounter\./);
  }
  const obsolete = museum();
  Object.assign(obsolete.encounter!, { loss: caught });
  assert.throws(() => initialState(obsolete), /encounter\.loss:/);
  const blank = museum();
  blank.endings![0].text = '';
  assert.throws(() => initialState(blank), /endings\[0\]\.text:/);
  const a = museum();
  delete a.encounter;
  delete a.endings;
  assert.doesNotThrow(() => initialState(a));
});

test('a single noisy condition behaves like a one-entry list and keeps its diagnostic path', async () => {
  const outcomes = [];
  const carrying = { carrying: 'clock' };
  for (const noisy of [carrying, [carrying]]) {
    const a = museum();
    a.encounter!.noisy = noisy;
    const dock = await run(a, fixtureTurn('take torch', op('take', 'torch')), 'east',
      fixtureTurn('whistle at the alarm', op('whistle', 'alarm')), 'north');
    const took = await step(a, dock, fixtureTurn('take clock', op('take', 'clock')));
    assert.equal(took.state.encounter?.stage, 'alert');
    once(took.reply, guards.noise);
    outcomes.push(took);
  }
  assert.deepEqual(outcomes[0], outcomes[1]);
  const a = museum();
  a.encounter!.noisy = { carrying: 'missing' };
  assert.throws(() => initialState(a), /encounter\.noisy\.carrying:/);
});

test('moving within danger preserves the alert and retreat while spending one tick', async () => {
  const a = museum();
  a.locations[1].routes.push({ id: 'alcove', to: 'niche', label: 'Into the niche', aliases: ['niche'] });
  a.locations.push({ id: 'niche', name: 'Niche', parentLocation: 'gallery',
    description: 'A marble alcove.', routes: [{ id: 'leave', to: 'gallery', label: 'Step out', aliases: ['leave'] }] });
  const entry = await run(a, fixtureTurn('take torch', op('take', 'torch')), 'east');
  const alert = resolveProposal(a, entry, op('move', 'east')).state;
  assert.equal(alert.encounter?.stage, 'alert');
  const turn = await play(a, alert, 'step into the niche', operations(op('move', 'alcove')));
  assert.equal(turn.state.location, 'niche');
  assert.equal(turn.event?.enteredDanger, undefined);
  assert.deepEqual(turn.state.encounter, alert.encounter);
  assert.equal(turn.state.properties['torch.charge'], Number(alert.properties['torch.charge']) - 1);
  assert.equal(briefing(a, turn.state).routes.find(r => r.wayBack)?.id, 'west');
  assert.equal(resolveProposal(a, turn.state, op('move', 'east')).state.lost, true);
  assert.equal(resolveProposal(a, turn.state, op('move', 'west')).state.location, 'entry');
});

test('relocation spends one tick and brings danger without granting a retreat route', async () => {
  for (const player of [true, false]) {
    const a = museum();
    a.objects[1].onTurnStepEnd![0].if = [{ 'torch.on': true }, { at: 'entry' }];
    a.objects.push({ id: 'switch', name: 'Switch', aliases: [], startingLocation: 'entry', examination: 'A switch.' });
    a.interactions.push(interaction('press', 'switch', 'press switch', player ? { type: 'movePlayer', to: 'gallery' }
      : { type: 'moveObject', objectId: 'watch', to: { location: 'entry' } }, 'The lift arrives.'));
    const start = await run(a, fixtureTurn('take torch', op('take', 'torch')));
    const trip = await step(a, start, fixtureTurn('press switch', op('press', 'switch')));
    assert.equal(trip.event?.enteredDanger, true);
    assert.equal(trip.state.encounter?.stage, 'listening');
    assert.equal(trip.state.properties['torch.charge'], Number(start.properties['torch.charge']) - 1);
    assert.ok(briefing(a, trip.state).routes.every(r => !r.wayBack));
    assert.equal(resolveProposal(a, trip.state, op('move', player ? 'west' : 'east')).outcome, 'blocked');
  }
});

test('noise from a refusal breaks cover and spends one tick', async () => {
  const a = museum();
  a.player = { properties: { rattling: false } };
  a.encounter!.noisy = [{ carrying: 'coins' }, { 'player.rattling': true }];
  a.interactions[0].blockers = [{ if: { carrying: 'coins' }, text: 'The coins slip.',
    effect: { type: 'set', property: 'player.rattling', value: true } }];
  const start = await run(a, fixtureTurn('take torch', op('take','torch')), fixtureTurn('take coins', op('take','coins')),
    'east', fixtureTurn('wait', op('wait')));
  assert.equal(start.encounter?.covered, true);
  const failed = await step(a, start, fixtureTurn('throw', op('throw','alarm')));
  assert.equal(failed.state.encounter?.covered, false);
  assert.equal(failed.state.encounter?.stage, 'alert');
  assert.equal(failed.state.properties['torch.charge'], Number(start.properties['torch.charge']) - 1);
  once(failed.reply, guards.noise);
  once(failed.reply, guards.alert);
});
