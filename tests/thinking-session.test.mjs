import assert from 'node:assert/strict';
import test from 'node:test';
import { fresh, submit, undo } from '../experiments/thinking/session.mjs';

const answer = (reply = 'The bell rings.', memory = null, outcome = 'playing') => ({ reply, memory, outcome });
const write = (session, id, text, reply, memory, outcome) =>
  submit(session, { id, text }, () => answer(reply, memory, outcome));
const reload = session => JSON.parse(JSON.stringify(session));

test('only the two latest complete exchanges and private notebook reach the responder', async () => {
  const start = fresh();
  assert.deepEqual({ memory: start.memory, history: start.history, outcome: start.outcome },
    { memory: '', history: [], outcome: 'playing' });
  let session = await write(start, '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
  session = await write(session, '2', 'Who is here?', 'The keeper is here.');
  session = await write(session, '3', 'Look around.', 'A bell swings overhead.');
  const untouched = reload(session);
  const result = await submit(session, { id: '4', text: 'Ring the bell.' }, input => {
    assert.deepEqual(input, {
      memory: 'In the tower.',
      recent: [
        { text: 'Who is here?', reply: 'The keeper is here.' },
        { text: 'Look around.', reply: 'A bell swings overhead.' },
      ],
      text: 'Ring the bell.',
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
  assert.deepEqual(fresh(), start);
});

test('a stalled responder leaves the prior snapshot untouched and a failed ID can be retried', async () => {
  const session = await write(fresh(), '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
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
  const terminal = reload(await submit(fresh(), command, respond));
  assert.equal(await submit(terminal, command, respond), terminal);
  await assert.rejects(submit(terminal, { ...command, text: command.text + ' ' }, respond), /ID already used/);
  await assert.rejects(submit(terminal, { ...command, id: 'later' }, respond), /has ended/);
  assert.equal(calls, 1);
});

test('undo restores the latest meaningful change and discards subsequent questions and refusals', async () => {
  const initial = fresh();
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
  const before = await write(fresh(), '1', 'Ask the keeper.', 'The keeper points at a staircase.');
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
  const seed = reload(await write(fresh(), '1', 'Go to the pier.', 'You reach the pier.', 'At the pier.'));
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
    await assert.rejects(submit(fresh(), command, () => assert.fail('Unexpected responder')), /Invalid Thinking command/);
  }
});

test('an invalid response commits neither field and never consumes its ID or adds an undo point', async () => {
  const session = await write(fresh(), '1', 'Go to the tower.', 'You reach the tower.', 'In the tower.');
  const original = reload(session);
  for (const response of [
    null, [], { reply: 'Yes.', outcome: 'playing' }, { ...answer(), tool: 'wait' },
    answer(' '), answer('x'.repeat(4001)), answer('Valid reply.', ' '),
    answer('Valid reply.', 'x'.repeat(4001)), answer('Valid reply.', 'Valid memory.', 'finished'),
    answer('Valid reply.', 2),
  ]) {
    await assert.rejects(submit(session, { id: '2', text: 'Look.' }, () => response), /Invalid Thinking reply/);
    assert.deepEqual(session, original);
  }
  const limit = 'x'.repeat(4000);
  const result = await write(session, '2', 'x'.repeat(1000), limit, limit);
  assert.equal(result.history.length, 2);
  assert.equal(result.history.at(-1).reply, limit);
  assert.equal(result.memory, limit);
  assert.deepEqual(undo(result), original);
});

test('the short trial bounds retained turns while keeping committed retries available', async () => {
  let session = fresh();
  for (let i = 0; i < 100; i++) session = await write(session, String(i), 'Look.', 'The room remains quiet.');
  assert.equal(session.history.length, 100);
  assert.equal(await submit(session, { id: '0', text: 'Look.' }, () => assert.fail('Unexpected responder')), session);
  await assert.rejects(submit(session, { id: '100', text: 'Look.' }, () => assert.fail('Unexpected responder')), /turn limit/);
});
