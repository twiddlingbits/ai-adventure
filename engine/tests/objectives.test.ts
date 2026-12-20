import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../authoring/templates/starter.json' with { type: 'json' };
import { briefing, initialState, play, scene, type Adventure, type Evidence } from '../index.ts';
import { action, operations } from './operations.ts';

const main = { id: 'main', text: 'Bring the kite back.' };
const open = action('open', 'gate');
const take = action('take', 'kite');
const south = action('move', 'south');
const north = action('move', 'north');
function draft(): Adventure {
  const story = structuredClone(starter) as Adventure;
  story.objectives = [{ ...main }];
  return story;
}

test('the primary objective picks the first matching text and has a neutral victory fallback', async () => {
  const story = draft();
  story.objectives = [{
    ...main,
    when: [
      { if: { 'gate.open': true }, text: 'Follow the garden path.' },
      { if: { carrying: 'kite' }, text: 'Open the gate.' },
    ],
  }];
  const start = initialState(story);
  assert.equal(scene(story, start).objective, main.text);
  assert.ok(!Object.hasOwn(scene(story, start), 'optionalObjectives'));
  assert.ok(!Object.hasOwn(briefing(story, start).scene, 'optionalObjectives'));
  const picked = (await play(story, start, 'Take the kite', operations(take))).state;
  assert.equal(scene(story, picked).objective, 'Open the gate.');
  const opened = (await play(story, picked, 'Open the gate', operations(open))).state;
  assert.equal(scene(story, opened).objective, 'Follow the garden path.');
  const won = (await play(story, opened, 'south', operations())).state;
  assert.equal(won.won, true);
  assert.equal(scene(story, won).objective, 'Adventure complete');
});

test('a compound visit remembers lasting goals, shows local goals and recomputes completion', async () => {
  const story = draft();
  delete story.endings;
  story.objects.find(({ id }) => id === 'gate')!.discovery = [{ text: 'The hinge is marked.' }];
  const cargo = 'Carry the ribboned parcel.';
  const local = 'Check the garden path.';
  const lasting = 'Chart the garden boundary.';
  const initial = 'Open a route between the rooms.';
  const secret = 'Maintain the sundial.';
  story.objectives.push(
    { id: 'cargo', optional: true, text: cargo, completedIf: { carrying: 'kite' } },
    { id: 'local', optional: true, text: local, visibleIf: { at: 'garden' }, completedIf: { at: 'garden' } },
    { id: 'lasting', optional: true, text: lasting, revealIf: { at: 'garden' }, completedIf: { carrying: 'kite' } },
    { id: 'initial', optional: true, text: initial, revealIf: { at: 'dunes' }, completedIf: { 'gate.open': true } },
    { id: 'secret', optional: true, text: secret, revealIf: { known: 'gate' }, completedIf: { 'gate.open': false } },
  );
  const start = initialState(story);
  assert.deepEqual(start.revealedObjectives, ['initial']);
  assert.deepEqual(scene(story, start).optionalObjectives, [
    { text: cargo, completed: false }, { text: initial, completed: false },
  ]);
  assert.doesNotMatch(JSON.stringify(briefing(story, start)), /sundial|garden boundary|garden path|revealIf|completedIf/);
  const opened = (await play(story, start, 'Open the gate', operations(open))).state;
  let arrived: Evidence | undefined;
  const returned = await play(story, opened, 'Go south and come straight back north', {
    async converse(_input, perform) {
      arrived = perform(south);
      perform(north);
      return '';
    },
  });
  assert.equal(returned.state.location, 'dunes');
  assert.equal(arrived?.stop, undefined);
  assert.deepEqual(arrived?.briefing.scene.optionalObjectives, [
    { text: cargo, completed: false },
    { text: local, completed: true },
    { text: lasting, completed: false },
    { text: initial, completed: true },
  ]);
  assert.deepEqual(opened.revealedObjectives, ['initial']);
  assert.deepEqual([...returned.state.revealedObjectives!].sort(), ['initial', 'lasting']);
  assert.equal(returned.reply.split(lasting).length, 2);
  assert.ok(!returned.reply.includes(secret));
  assert.deepEqual(scene(story, returned.state).optionalObjectives, [
    { text: cargo, completed: false }, { text: lasting, completed: false }, { text: initial, completed: true },
  ]);

  const saved = JSON.parse(JSON.stringify(returned.state));
  const revisited = await play(story, saved, 'south', operations());
  assert.ok(!revisited.reply.includes(lasting));
  assert.deepEqual(revisited.state.revealedObjectives, saved.revealedObjectives);
  const held = (await play(story, saved, 'Take the kite', operations(take))).state;
  for (const command of ['GOALS', 'JOURNAL']) {
    const result = await play(story, held, command, {});
    assert.match(result.reply, /optional/i);
    assert.match(result.reply, /complete/i);
    assert.ok(result.reply.includes(lasting));
    assert.ok(!result.reply.includes(secret));
    assert.ok(!result.reply.includes(local));
    assert.deepEqual(result.state, held);
  }
  const drop = action('drop', 'kite', { method: 'drop', destination: 'here' });
  const dropped = (await play(story, held, 'Drop the kite', operations(drop))).state;
  const goals = briefing(story, dropped).scene.optionalObjectives;
  assert.deepEqual(goals, [
    { text: cargo, completed: false }, { text: lasting, completed: false }, { text: initial, completed: true },
  ]);
  assert.equal(dropped.won, false);
});

test('a costly refusal can reveal a goal through an automatic change', async () => {
  const story = draft();
  const objective = 'Watch the survey timer run down.';
  story.objects.push({
    id: 'timer', name: 'Timer', startingLocation: 'dunes', aliases: [], examination: 'The hands turn.',
    properties: { ticks: { initial: 2, max: 2 } },
    onStep: [{ effect: { type: 'decrement', property: 'ticks' } }],
  });
  story.objectives.push({
    id: 'watch-timer', optional: true, text: objective, revealIf: { 'timer.ticks': 1 }, completedIf: { 'timer.ticks': 0 },
  });
  const gate = story.interactions[0];
  gate.cost = 1;
  gate.blockers = [{ if: { notCarrying: 'kite' }, text: 'Bring the kite first.', failureEvent: 'The bolt rattles.' }];
  const start = initialState(story);
  const looked = await play(story, start, 'Look around', operations(action('look')));
  assert.equal(looked.state.properties['timer.ticks'], 2);
  assert.equal(scene(story, looked.state).optionalObjectives, undefined);
  const refused = await play(story, looked.state, 'Open the gate', operations(open));
  assert.equal(refused.event?.outcome, 'blocked');
  assert.equal(refused.state.properties['timer.ticks'], 1);
  assert.equal(refused.reply.split(objective).length, 2);
  assert.deepEqual(refused.state.revealedObjectives, ['watch-timer']);
  assert.deepEqual(scene(story, refused.state).optionalObjectives, [{ text: objective, completed: false }]);
  const again = await play(story, refused.state, 'Open the gate again', operations(open));
  assert.equal(again.state.properties['timer.ticks'], 0);
  assert.deepEqual(scene(story, again.state).optionalObjectives, [{ text: objective, completed: true }]);
  assert.ok(!again.reply.includes(objective));
  assert.equal(again.state.won, false);
  assert.equal(scene(story, start).optionalObjectives, undefined);
});

test('malformed objective lists and conditions report the author field', () => {
  const goal = { id: 'extra', optional: true, text: 'Track the kite.', completedIf: { carrying: 'kite' } };
  const when = (condition: unknown) => ({ ...main, when: [{ if: condition, text: 'Keep going.' }] });
  const invalid: [unknown, RegExp][] = [
    [{ start: main.text }, /objectives:/],
    [[], /objectives:/],
    [[main, ...Array.from({ length: 9 }, (_, i) => ({ ...goal, id: 'goal-' + i }))], /objectives:/],
    [[goal], /objectives/],
    [[main, { ...goal, text: 'x'.repeat(201) }], /objectives.*text/],
    [[main, { ...main, id: 'other' }], /objectives/],
    [[main, { ...goal, id: main.id }], /objectives.*id/],
    [[main, { ...goal, optional: false }], /objectives.*optional/],
    [[{ ...main, text: ' ' }], /objectives.*text/],
    [[{ ...main, revealIf: { at: 'dunes' } }], /objectives.*revealIf/],
    [[main, { ...goal, won: 'Finished' }], /objectives.*won/],
    [[main, { ...goal, completedIf: undefined }], /objectives.*completedIf/],
    [[main, { ...goal, visibleIf: { at: 'dunes' }, revealIf: { at: 'garden' } }], /objectives(?:\.|\[)/],
    [[main, { ...goal, visibleIf: [] }], /objectives.*visibleIf/],
    [[main, { ...goal, revealIf: [] }], /objectives.*revealIf/],
    [[main, { ...goal, completedIf: [] }], /objectives.*completedIf/],
    [[main, { ...goal, completedIf: { 'parameters.answer': 'kite' } }], /objectives.*completedIf/],
    [[when([])], /objectives.*when\[0\]\.if/],
    [[when(undefined)], /objectives.*when\[0\]\.if/],
    [[when({ at: 'missing' })], /objectives.*when\[0\]\.if\.at/],
  ];
  for (const [objectives, error] of invalid)
    assert.throws(() => initialState(Object.assign(draft(), { objectives })), error);
  assert.throws(() => initialState(Object.assign(draft(), { quest: {} })), /quest: unknown field/);
});

test('the engine adds a new objective notice only if the GM omitted it', async () => {
  const story = draft();
  story.objectives.push({ id: 'extra', optional: true, text: 'Keep the kite.',
    revealIf: { 'gate.open': true }, completedIf: { carrying: 'kite' } });
  const notice = 'New optional objective: Keep the kite.';
  for (const line of ['Gate open.', 'Gate open. ' + notice]) {
    const result = await play(story, initialState(story), 'Open the gate', {
      async converse(_, perform) { perform(open); return line; },
    });
    assert.equal(result.reply, 'Gate open. ' + notice);
  }
});
