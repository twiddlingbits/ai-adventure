import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import { briefing, initialState, play, resolveProposal, scene, type Adventure } from '../../../engine/classic/index.ts';
import { advance, fresh, rewind, view } from '../../../game-server/classic/playthrough.ts';
import { action, operations } from './operations.ts';

function draft() {
  const a = structuredClone(starter) as Adventure;
  delete a.objects[0].startingLocation;
  a.objects.push({ id: 'cap', name: 'Cap', aliases: [], portable: true, examination: 'A blue cap.' });
  a.startingInventory = ['cap', 'kite'];
  return a;
}

const drop = action('drop', 'kite', { method: 'drop', destination: 'here' });

test('starting equipment is held before setup, in authored order, with a single current placement', () => {
  const a = draft();
  a.world = { onTurnStart: [{ if: { carrying: 'kite' }, text: 'The ribbon tickles you.',
    effect: { type: 'set', property: 'gate.open', value: true } }] };
  const opening: string[] = [];
  const start = initialState(a, opening);
  assert.deepEqual(opening, ['The ribbon tickles you.']);
  assert.deepEqual(scene(a, start).inventory, ['Cap', 'Kite']);
  assert.deepEqual(briefing(a, start).objects.filter(o => o.held).map(o => o.name).sort(), ['Cap', 'Kite']);
  assert.doesNotMatch(scene(a, start).description, /grass/);
  const after = resolveProposal(a, start, drop).state;
  assert.deepEqual(after.positions.kite, { kind: 'floor', location: 'dunes' });
  assert.deepEqual(scene(a, after).inventory, ['Cap']);
  assert.deepEqual(scene(a, resolveProposal(a, after, action('take', 'kite')).state).inventory, ['Cap', 'Kite']);
  assert.deepEqual(initialState(a), start);
});

test('blocked drop spends one step, applies only the first consequence and keeps the item', () => {
  const a = draft();
  a.objects[0].drop = { blockers: [
    { if: { 'gate.open': false }, text: 'The string catches.', effect: { type: 'set', property: 'gate.open', value: true } },
    { if: { 'gate.open': false }, text: 'Wrong refusal.' },
  ] };
  a.world = { onStepResolved: [
    { if: [{ 'system.action': { in: ['drop'] } }, { 'system.targetId': { in: ['kite'] } },
      { 'system.result': { in: ['blocked'] } }], text: 'The bolt slips.' },
    { if: [{ 'system.targetId': { in: ['kite'] } }, { 'system.result': { in: ['succeeded'] } }],
      text: 'The string falls.' },
  ] };
  const start = initialState(a);
  const blocked = resolveProposal(a, start, drop);
  assert.equal(blocked.tookStep, true);
  assert.equal(blocked.outcome, 'blocked');
  assert.equal(blocked.state.positions.kite.kind, 'held');
  assert.equal(blocked.state.properties['gate.open'], true);
  assert.match(blocked.reply, /The string catches\..*The bolt slips\./);
  assert.doesNotMatch(blocked.reply, /Wrong|falls/);
  const ok = resolveProposal(a, blocked.state, drop);
  assert.match(ok.reply, /The string falls/);
  assert.equal(ok.state.positions.kite.kind, 'floor');
  assert.equal(resolveProposal(a, start, { ...drop, destination: 'unknown' }).state.properties['gate.open'], false);
  assert.equal(resolveProposal(a, start, { ...drop, method: 'throw' }).state.properties['gate.open'], false);
  assert.equal(start.properties['gate.open'], false);
});

test('step conditions refer to this object and result only, across stages and compound orders', async () => {
  const a = draft();
  a.world = { onStepResolved: [
    { if: [{ 'system.action': { in: ['examine'] } }, { 'system.targetId': { in: ['kite'] } },
      { 'system.result': { in: ['observed'] } }], text: 'A ribbon falls.',
      effect: { type: 'moveObject', objectId: 'kite', from: { system: 'inventory' }, to: { system: 'here' } } },
    { if: [{ 'system.targetId': { in: ['kite'] } }, { 'system.result': { notIn: ['succeeded', 'blocked'] } },
      { notCarrying: 'kite' }], text: 'It lands.' },
    { forEach: ['gate'], if: { 'system.targetId': { in: ['self'] } }, text: 'The hinges creak.' },
    { if: { 'system.targetId': { notIn: ['cap', 'kite', 'gate'] } }, text: 'Wrong object.' },
  ] };
  const start = initialState(a);
  const read = resolveProposal(a, start, action('examine', 'kite'));
  assert.match(read.reply, /A ribbon falls\. It lands\./);
  assert.equal(read.state.positions.kite.kind, 'floor');
  assert.doesNotMatch(resolveProposal(a, read.state, action('wait')).reply, /lands|Wrong|falls/);
  assert.match(resolveProposal(a, start, action('examine', 'gate')).reply, /hinges/);
  assert.doesNotMatch(resolveProposal(a, start, action('examine', 'cap')).reply, /falls|hinges/);
  const order = await play(a, start, 'Open, go south', operations(action('open', 'gate'), action('move', 'south')));
  assert.equal(order.state.won, true);
  assert.doesNotMatch(order.reply, /Wrong object/);
});

test('an opted-in inventory command spends one observation and can be undone, reads stay free', async () => {
  const a = draft();
  a.inventoryTakesStep = true;
  a.world = { onStepResolved: [{ if: [{ 'system.action': { in: ['inventory'] } }, { 'system.result': { in: ['observed'] } }],
    effect: { type: 'set', property: 'gate.open', value: true }, text: 'The wind rises.' }] };
  a.endings!.unshift({ outcome: 'lose', if: { 'gate.open': true }, text: 'The kite blows away.' });
  const run = fresh(a, 'Tester');
  assert.equal(view(a, run).scene.inventoryTakesStep, true);
  for (const text of ['inventory', 'I', 'inv.']) {
    const result = await play(a, run.state, text, {});
    assert.equal(result.event?.action, 'inventory');
    assert.equal(result.event?.outcome, 'observed');
    assert.equal(result.reply, 'You are carrying Cap, Kite. The wind rises. The kite blows away.');
    assert.equal(result.state.lost, true);
    const command = { runId: run.runId, requestId: 'one', revision: 0, action: 'submit' as const, text };
    const after = advance(a, run, command, result);
    const undo = rewind(a, after, { ...command, requestId: 'two', revision: 1, action: 'undo' });
    assert.deepEqual(undo?.state, run.state);
  }
  assert.equal(resolveProposal(a, run.state, action('inventory')).state.lost, true);
  assert.throws(() => resolveProposal(a, run.state, action('inventory', 'cap')));
  for (const text of ['inventory?', 'HELP', 'exits', 'SCORE']) {
    const result = await play(a, run.state, text, {});
    assert.equal(result.event, undefined);
    assert.deepEqual(result.state, run.state);
  }
  const read = await play(a, run.state, 'What am I carrying?', {
    async converse(_, perform) {
      perform({ kind: 'inspect', subject: 'inventory' });
      return 'A cap and a kite.';
    },
  });
  assert.deepEqual(read.state, run.state);
  assert.equal(read.reply, 'A cap and a kite.');
  const plain = draft();
  assert.throws(() => resolveProposal(plain, initialState(plain), action('inventory')));
  assert.equal((await play(plain, initialState(plain), 'i', {})).event, undefined);
});

test('exact action replies use the resolved text once and preserve the ending and free conversation', async () => {
  const a = draft();
  a.verbatim = true;
  a.world = { onStepResolved: [{ if: { 'system.action': { in: ['open'] } }, text: 'Creeeak!' }] };
  const start = initialState(a);
  const result = await play(a, start, 'Open and go south', {
    async converse(_, perform) {
      perform(action('open', 'gate'));
      perform(action('move', 'south'));
      return 'A different ending.';
    },
  });
  assert.equal(result.state.won, true);
  assert.match(result.reply, /^The bolt slides back\. The gate swings open to the south\. Creeeak!/);
  assert.match(result.reply, /A small hand reaches for the string\.$/);
  assert.equal(result.reply.split('Creeeak!').length, 2);
  assert.doesNotMatch(result.reply, /different ending/);
  assert.equal((await play(a, start, 'How is the weather?', { async converse() { return 'Breezy.'; } })).reply, 'Breezy.');
});

test('guessed contents and incomplete drops cannot trigger an event or spend a step', async () => {
  const a = draft();
  a.startingInventory = ['cap'];
  a.objects[0].inside = 'cap';
  a.objects[2].container = {};
  a.objects[2].properties = { open: false };
  a.world = { onStepResolved: [
    { if: { 'system.targetId': { in: ['kite'] } }, text: 'Hidden ribbon.' },
    { if: { 'system.result': { in: ['blocked'] } }, effect: { type: 'set', property: 'gate.open', value: true } },
  ] };
  const start = initialState(a);
  assert.deepEqual(scene(a, start).inventory, ['Cap']);
  for (const guess of [action('take', 'kite'), drop]) {
    const result = resolveProposal(a, start, guess);
    assert.doesNotMatch(result.reply, /kite|ribbon/i);
    assert.deepEqual(result.state, start);
    assert.ok(!result.tookStep);
    await assert.rejects(play(a, start, 'try', operations(guess)), { name: 'InvalidProposal' });
  }
  for (const step of [action('drop'), action('drop', 'cap'), action('drop', 'cap', { method: 'drop' }),
    action('drop', 'cap', { destination: 'here' })]) {
    const result = await play(a, start, 'drop', operations(step));
    assert.equal(result.event?.outcome, 'clarify');
    assert.deepEqual(result.state, start);
  }
  const thrown = resolveProposal(a, start, action('drop', 'cap', { method: 'throw', destination: 'unknown' }));
  assert.equal(thrown.tookStep, true);
  assert.equal(thrown.state.properties['gate.open'], true);
});

test('a drop blocker cannot expose a private count as repeated player actions', () => {
  const a = draft();
  a.objects[1].properties!.hits = { initial: 0, max: 43 };
  a.interactions.push({ verb: 'knock', targetId: 'gate', gmActionMeaning: 'Knock on the gate.',
    effect: { type: 'increment', property: 'hits' }, onSuccess: 'There is an echo.' });
  a.objects[0].drop = { blockers: [{ if: { 'gate.open': false }, text: 'Wait.',
    effect: { type: 'set', property: 'gate.hits', value: 42 } }] };
  const result = resolveProposal(a, initialState(a), drop);
  assert.equal(result.state.properties['gate.hits'], 42);
  const knock = briefing(a, result.state).actions.find(entry => entry.verb === 'knock');
  assert.ok(knock);
  assert.equal(knock.observedCount, undefined);
});

test('reject invalid placements, options, blockers and stage-only conditions before setup', () => {
  for (const patch of [
    { startingInventory: ['kite', 'kite'] }, { startingInventory: ['gate'] },
    { startingInventory: ['missing'] }, { startingInventory: [] }, { inventoryTakesStep: 1 }, { verbatim: 'yes' },
  ]) assert.throws(() => initialState(Object.assign(draft(), patch)), /Invalid adventure/);
  const twice = draft();
  twice.objects[0].startingLocation = 'dunes';
  assert.throws(() => initialState(twice), /startingInventory/);
  const empty = draft();
  empty.objects[0].drop = { blockers: [] };
  assert.throws(() => initialState(empty), /blockers/);
  for (const guard of [
    { 'system.targetId': { in: ['unknownId'] } }, { 'system.targetId': { in: ['kite', 'kite'] } },
    { 'system.result': { in: ['failure'] } }, { 'system.result': { notIn: [] } },
    { 'system.action': { in: ['inventory'] } },
  ]) {
    const a = draft();
    Object.assign(a, { world: { onStepResolved: [{ if: guard, text: 'Invalid.' }] } });
    assert.throws(() => initialState(a), /Invalid adventure/);
  }
  const travel = draft();
  travel.world = { onMoveAttempt: [{ if: { 'system.targetId': { in: ['kite'] } }, result: 'blocked', text: 'Wait.' }] };
  assert.throws(() => initialState(travel), /requires onStepResolved/);
});
