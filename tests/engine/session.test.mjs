import assert from 'node:assert/strict';
import test from 'node:test';
import { start as openGame, submit, undo, validEnvelope, validScene } from '../../engine/turns.mjs';

const answer = (reply = 'The bell rings.', memory = null, outcome = 'playing', scene = null) => ({ reply, memory, outcome, scene });
const write = (session, id, text, reply, memory, outcome, scene) =>
  submit(session, { id, text }, () => answer(reply, memory, outcome, scene));
const openingAt = (scene = pier) => openGame(() => answer('Fog lifts.', null, 'playing', scene));
const reload = session => JSON.parse(JSON.stringify(session));

test('the responder receives the notebook, two exchanges and public scene', async () => {
  const start = await openingAt();
  assert.deepEqual({ memory: start.memory, history: start.history, outcome: start.outcome },
    { memory: '', history: [], outcome: 'playing' });
  let session = await write(start, '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
  session = await write(session, '2', 'Who is here?', 'The keeper is here.');
  session = await write(session, '3', 'Look around.', 'A bell swings overhead.');
  const untouched = reload(session);
  const result = await submit(session, { id: '4', text: 'Ring the bell.' }, input => {
    assert.deepEqual(input, {
      phase: 'move', memory: 'In the tower.',
      recent: [
        { text: 'Who is here?', reply: 'The keeper is here.' },
        { text: 'Look around.', reply: 'A bell swings overhead.' },
      ],
      text: 'Ring the bell.',
      scene: pier,
    });
    input.recent[0].reply = 'Surreptitious edit';
    input.recent.length = 0;
    input.memory = 'Uncommitted change';
    return answer();
  });
  assert.deepEqual(session, untouched);
  assert.deepEqual(result.history.slice(0, 3), session.history);
  assert.deepEqual(result.history.at(-1), { text: 'Ring the bell.', reply: 'The bell rings.' });
  assert.equal(result.memory, 'In the tower.');
  assert.deepEqual(start.history, []);
  assert.deepEqual(await openingAt(), start);
});

test('a stalled responder leaves the prior snapshot untouched and a failed ID can be retried', async () => {
  const session = await write(await openingAt(), '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
  const original = reload(session);
  const response = Promise.withResolvers();
  const command = { id: '2', text: 'Ring the bell.' };
  const pending = submit(session, command, () => response.promise);
  assert.deepEqual(session, original);
  response.reject(new Error('Timed out'));
  await assert.rejects(pending, /Timed out/);
  assert.deepEqual(session, original);
  const recovered = await submit(session, command, () => answer('You ring it.', 'The bell rang.'));
  assert.equal(recovered.history.length, 2);
  assert.equal(recovered.history.at(-1).reply, 'You ring it.');
  assert.equal(recovered.memory, 'The bell rang.');
});

test('exact IDs are deduplicated after JSON reload, including a terminal receipt', async () => {
  let calls = 0;
  const respond = () => {
    calls++;
    return answer('You make it back.', 'Back at the inn.', 'won');
  };
  const command = { id: 'return', text: 'Return to the inn.' };
  const terminal = reload(await submit(await openingAt(), command, respond));
  assert.equal(await submit(terminal, command, respond), terminal);
  await assert.rejects(submit(terminal, { ...command, text: command.text + ' ' }, respond), /ID already used/);
  await assert.rejects(submit(terminal, { ...command, id: 'later' }, respond), /has ended/);
  assert.equal(calls, 1);
});

test('undo restores the latest meaningful change and discards subsequent questions and refusals', async () => {
  const initial = await openingAt();
  const question = await write(initial, '0', 'Where am I?', 'At the pier.');
  assert.equal(undo(question), question);
  const tower = await write(question, '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
  const held = await write(tower, '2', 'Take the key.', 'You have the key.', 'In the tower. Holding the key.');
  const same = await write(held, '3', 'Who is here?', 'The keeper is here.', held.memory + '\n');
  const refusal = await write(same, '4', 'Open the window.', 'It is jammed.');
  const reset = undo(reload(refusal));
  assert.deepEqual(reset, tower);
  assert.deepEqual(undo(reset), question);
  // A discarded request is no longer a receipt on this branch.
  const branch = await write(reset, '2', 'Leave the key.', 'The key stays on the hook.');
  assert.equal(branch.history.at(-1).text, 'Leave the key.');
  assert.equal(refusal.history.length, 5);
});

test('either ending is meaningful even with the same notebook and undo permits play', async () => {
  const before = await write(await openingAt(), '1', 'Ask the keeper.', 'The keeper points at a staircase.');
  for (const outcome of ['won', 'lost']) {
    const terminal = await write(before, '2', 'Climb the tower.', 'The story ends.', null, outcome);
    assert.equal(terminal.outcome, outcome);
    assert.equal(terminal.memory, before.memory);
    await assert.rejects(write(terminal, '3', 'Look around.'), /has ended/);
    const restored = undo(terminal);
    assert.deepEqual(restored, before);
    const continued = await write(restored, '3', 'Stay put.', 'You wait by the staircase.');
    assert.equal(continued.outcome, 'playing');
    assert.equal(continued.history.at(-1).reply, 'You wait by the staircase.');
  }
});

test('branches have independent snapshots and request IDs', async () => {
  const seed = reload(await write(await openingAt(), '1', 'Go to the pier.', 'You reach the pier.', 'At the pier.'));
  const first = await write(seed, 'branch', 'Take the rope.', 'You have the rope.', 'Holding a rope.');
  const second = await write(seed, 'branch', 'Ask about the boat.', 'The boat has gone.');
  first.history[0].reply = 'Changed locally';
  assert.equal(seed.history[0].reply, 'You reach the pier.');
  assert.equal(second.history[0].reply, 'You reach the pier.');
  assert.equal(seed.memory, 'At the pier.');
  assert.equal(second.memory, 'At the pier.');
});

test('invalid commands never call the responder', async () => {
  for (const command of [
    null, ['id', 'text'], { id: 'x' }, { id: '', text: 'Look.' }, { id: 1, text: 'Look.' },
    { id: 'x'.repeat(129), text: 'Look.' }, { id: 'x', text: ' ' }, { id: 'x', text: 'x'.repeat(1001) },
    { id: 'x', text: 'Look.', memory: 'A forged notebook.' },
  ]) {
    await assert.rejects(submit(await openingAt(), command, () => assert.fail('Unexpected responder')), /Invalid Thinking command/);
  }
});

test('an invalid response preserves the snapshot and leaves its request retryable', async () => {
  const session = await write(await openingAt(), '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
  const original = reload(session);
  for (const response of [
    null, [], { reply: 'Yes.', outcome: 'playing' }, { ...answer(), tool: 'wait' },
    answer(' '), answer('x'.repeat(4001)), answer('Valid reply.', ' '),
    answer('Valid reply.', 'x'.repeat(8001)), answer('Valid reply.', 'Valid memory.', 'finished'),
    answer('Valid reply.', 2),
  ]) {
    await assert.rejects(submit(session, { id: '2', text: 'Look.' }, () => response), /Invalid Thinking reply/);
    assert.deepEqual(session, original);
  }
  const limit = 'x'.repeat(4000);
  const result = await write(session, '2', 'x'.repeat(1000), limit, limit + limit);
  assert.equal(result.history.length, 2);
  assert.equal(result.history.at(-1).reply, limit);
  assert.equal(result.memory, limit + limit);
  assert.deepEqual(undo(result), original);
});

test('long journeys keep early retries idempotent while sending only two recent exchanges', async () => {
  let session = await openingAt();
  for (let i = 0; i < 150; i++) session = await write(session, String(i), 'Look.', 'Observation ' + i);
  session = reload(session);
  assert.equal(await submit(session, { id: '0', text: 'Look.' }, () => assert.fail('Unexpected responder')), session);
  const won = await submit(session, {id:'150', text:'Board.'}, ({recent}) => {
    assert.deepEqual(recent.map(t => t.reply), ['Observation 148', 'Observation 149']);
    return answer('You sail.', null, 'won');
  });
  assert.equal(won.history.length, 151);
  assert.equal(won.outcome, 'won');
  assert.deepEqual(undo(won), session);
});

const pier = {
  location: 'Pier',
  description: 'A boat tugs at its mooring.',
  exits: ['Up to the tower', 'East to the inn'],
  inventory: [],
  objective: 'Ring the bell.',
  optionalObjectives: ['Find the silver key.'],
};

test('the public scene is a complete plain record of bounded Unicode strings', () => {
  assert.equal(validScene(pier), true);
  assert.equal(validScene({
    ...pier,
    location: 'x'.repeat(100),
    description: '🌊'.repeat(210),
    objective: 'x'.repeat(180),
    exits: Array(16).fill('x'.repeat(160)),
  }), true);
  const sparse = Array(1);
  const inherited = Object.assign(Object.create({ extra: 'private' }), pier);
  const getter = { ...pier };
  Object.defineProperty(getter, 'objective', { get() { assert.fail('No getter invocation'); } });
  const partial = { ...pier };
  delete partial.optionalObjectives;
  for (const invalid of [
    null, [], partial, inherited, getter, { ...pier, secret: 'private' },
    { ...pier, location: 'x'.repeat(101) }, { ...pier, description: '🌊'.repeat(211) }, { ...pier, objective: 'x'.repeat(181) },
    { ...pier, inventory: ['x'.repeat(161)] }, { ...pier, optionalObjectives: Array(17).fill('Find it.') },
    { ...pier, exits: sparse }, { ...pier, exits: 'Go east' }, { ...pier, inventory: [{ item: 'Coil' }] },
    { ...pier, location: '' }, { ...pier, description: '  ' }, { ...pier, exits: [''] },
    { ...pier, description: 'A boat.\nA sail.' }, { ...pier, exits: ['East\u0000'] },
    { ...pier, location: 'Pier\u0085' }, { ...pier, objective: 'Bell\u2028ring' },
    { ...pier, objective: 'Bell\u202ering' }, { ...pier, inventory: ['\ud800'] },
  ]) assert.equal(validScene(invalid), false);
});

test('the memory and edits envelopes both require a full scene or explicit null', () => {
  for (const [field, value] of [['memory', null], ['edits', []]]) {
    const envelope = { reply: 'The bell rings.', outcome: 'playing', [field]: value };
    assert.equal(validEnvelope(envelope, field), false);
    assert.equal(validEnvelope({ ...envelope, scene: null }, field), true);
    assert.equal(validEnvelope({ ...envelope, scene: pier }, field), true);
    assert.equal(validEnvelope({ ...envelope, scene: { location: 'Pier' } }, field), false);
    assert.equal(validEnvelope({ ...envelope, scene: pier, private: 'private' }, field), false);
  }
});

test('opening, responder and resulting scene arrays belong to separate snapshots', async () => {
  const opening = structuredClone(pier);
  const original = await openingAt(opening);
  opening.exits.push('Imaginary route');
  const proposed = { ...structuredClone(pier), location: 'Tower', inventory: ['Rope'] };
  const arrived = await submit(original, { id: '1', text: 'Go to the tower.' }, input => {
    assert.deepEqual(input.scene, pier);
    input.scene.exits.length = 0;
    return answer('You step inside.', null, 'playing', proposed);
  });
  proposed.inventory.push('False possession');
  assert.deepEqual(original.scene, pier);
  assert.deepEqual(arrived.scene.inventory, ['Rope']);
  const unchanged = await write(arrived, '2', 'Where am I?');
  assert.deepEqual(unchanged.scene, arrived.scene);
  assert.notEqual(unchanged.scene, arrived.scene);
  const restored = undo(reload(unchanged));
  assert.deepEqual(restored, original);
  restored.scene.exits.push('Only on restored branch');
  assert.deepEqual(arrived.scene.exits, pier.exits);
  assert.deepEqual(original.scene, pier);
});

test('key order leaves undo intact while a change to scene values can be undone on its own', async () => {
  const original = await openingAt(pier);
  const reordered = Object.fromEntries(Object.entries(pier).reverse());
  const observed = await write(original, '1', 'Look around.', 'The boat tugs at its mooring.', null, 'playing', reordered);
  assert.equal(undo(observed), observed);
  const nextScene = { ...pier, exits: ['East to the inn', 'Up to the tower'] };
  const changed = await write(observed, '2', 'Check the paths.', 'The east road comes into view.', null, 'playing', nextScene);
  const afterward = await write(changed, '3', 'What do I have?', 'Your hands are empty.');
  assert.deepEqual(undo(afterward), observed);
});

test('invalid scenes leave the reply, notebook, outcome and request uncommitted', async () => {
  const original = await openingAt(pier);
  const command = { id: '1', text: 'Ring the bell.' };
  const invalid = { ...pier, inventory: [23] };
  await assert.rejects(submit(original, command, () => answer('Victory.', 'Completed.', 'won', invalid)),
    /Invalid Thinking reply/);
  assert.deepEqual(original, await openingAt(pier));
  const accepted = await submit(original, command,
    () => answer('The bell rings.', 'Bell rung.', 'won', { ...pier, objective: 'Bell rung.' }));
  const resumed = reload(accepted);
  assert.equal(await submit(resumed, command, () => assert.fail('No duplicate response')), resumed);
  assert.deepEqual(resumed.scene, { ...pier, objective: 'Bell rung.' });
  assert.deepEqual(undo(resumed), original);
});

test('a scene accessor cannot change the public fields after validation', async () => {
  let reads = 0;
  const response = { ...answer(), get scene() { reads++; return null; } };
  await assert.rejects(submit(await openingAt(), { id: '1', text: 'look' }, () => response), /Invalid Thinking reply/);
  assert.equal(reads, 0);
});
