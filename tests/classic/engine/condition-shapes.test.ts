import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import { briefing, initialState, play, resolveProposal, scene, type Adventure } from '../../../engine/classic/index.ts';
import type { Condition, Conditions } from '../../../engine/classic/format/adventure.ts';
import { action } from './operations.ts';

const draft = () => structuredClone(starter) as Adventure;
const open: Condition = { 'gate.open': true };
const carrying: Condition = { carrying: 'kite' };

async function playthrough(wrap: (condition: Condition) => Conditions) {
  const story = draft();
  const [dunes] = story.locations;
  const [kite, gate] = story.objects;
  dunes.dark = 'The dunes are dark.';
  dunes.details = [{ if: wrap(open), text: 'A path winds into the garden.' }];
  dunes.routes[0].visibleIf = wrap(open);
  dunes.routes[0].blockers = [{ if: wrap({ notCarrying: 'kite' }), text: 'Bring the kite first.' }];
  story.endings = [{ outcome: 'win', if: wrap({ at: 'garden' }), text: 'You bring the kite home.' }];
  story.interactions[0].blockers![0].if = wrap(open);
  const main = story.objectives[0];
  assert.ok(!main.optional);
  const reminder = 'Remember to take the kite.';
  story.objectives.push({
    id: 'retrieve', optional: true, text: reminder, visibleIf: wrap(open), completedIf: wrap(carrying),
  });
  main.gmSolution = ['Inspect the gate, then take the kite.'];
  gate.touch = 'You feel the gate bolt.';
  gate.givesLightIf = wrap(open);
  gate.discovery = [{ text: 'The gate has a ribbon catch.' }];
  gate.cue = { if: wrap(open), text: 'The catch has a brass edge.' };
  kite.take = { blockers: [{ if: wrap({ notKnown: 'gate' }), text: 'Check what holds the ribbon first.' }] };
  kite.inventoryDescription = [{ if: wrap(carrying), text: 'ribbon loose' }];

  const start = initialState(story);
  const opening = scene(story, start);
  assert.equal(opening.description, 'The dunes are dark. You feel the gate bolt.');
  assert.deepEqual(opening.exits, []);
  assert.equal(opening.optionalObjectives, undefined);
  const opened = resolveProposal(story, start, action('open', 'gate'));
  assert.match(opened.reply, /A path winds into the garden/);
  const view = briefing(story, opened.state);
  assert.equal(view.scene.objective, main.text);
  assert.deepEqual(view.scene.optionalObjectives, [{ text: reminder, completed: false }]);
  assert.equal(view.routes[0].blocked, 'Bring the kite first.');
  const blocked = resolveProposal(story, opened.state, action('take', 'kite'));
  assert.equal(blocked.reply, 'Check what holds the ribbon first.');
  const hint = await play(story, blocked.state, 'hint', {
    async writeHint({ level, solutions }) {
      assert.equal(level, 'nudge');
      assert.deepEqual(solutions[0].steps, main.gmSolution);
      return { kind: 'nudge', text: 'Look at the kite.' };
    },
  });
  assert.equal(hint.reply, 'Look at the kite.');
  const examined = resolveProposal(story, hint.state, action('examine', 'gate'));
  assert.match(examined.reply, /The catch has a brass edge/);
  const taken = resolveProposal(story, examined.state, action('take', 'kite'));
  assert.deepEqual(scene(story, taken.state).inventory, ['Kite (ribbon loose)']);
  assert.deepEqual(scene(story, taken.state).optionalObjectives, [{ text: reminder, completed: true }]);
  const won = resolveProposal(story, taken.state, action('move', 'south'));
  assert.equal(won.state.won, true);
  return { opening, opened, view, blocked, hint, examined, taken, won };
}

test('single conditions and one-entry lists yield equal scenes, rulings and state', async () => {
  assert.deepEqual(await playthrough(condition => condition), await playthrough(condition => [condition]));
});

test('condition diagnostics preserve singleton and list paths', () => {
  const slots: [string, (story: Adventure) => object, string][] = [
    ['locations.dunes.details[0].if', story => story.locations[0].details![0], 'if'],
    ['locations.dunes.routes.south.visibleIf', story => story.locations[0].routes[0], 'visibleIf'],
    ['objects.gate.givesLightIf', story => story.objects.find(({ id }) => id === 'gate')!, 'givesLightIf'],
    ['interactions.open.blockers[0].if', story => story.interactions[0].blockers![0], 'if'],
    ['endings[0].if', story => story.endings![0], 'if'],
  ];
  for (const [path, select, field] of slots) {
    const unknown = { 'gate.missing': false };
    for (const [invalid, suffix] of [
      [unknown, '.gate.missing'],
      [[open, unknown], '[1].gate.missing'],
      [null, ''],
      ['gate.open', ''],
      [[false], '[0]'],
    ] as const) {
      const story = draft();
      Object.assign(select(story), { [field]: invalid });
      assert.throws(() => initialState(story), (error: Error) =>
        error.message.startsWith(`Invalid adventure at ${path}${suffix}:`));
    }
  }
});

test('conditional fields keep their existing empty-list behavior and blockers stays a list', () => {
  const story = draft();
  const [dunes] = story.locations;
  const gate = story.objects.find(({ id }) => id === 'gate')!;
  dunes.dark = 'The dunes are dark.';
  gate.givesLightIf = [];
  dunes.details = [{ if: [], text: 'The way is clear.' }];
  dunes.routes[0].visibleIf = [];
  story.endings = [{ outcome: 'win', if: { at: 'garden' }, text: 'You reach the garden.' }];
  const start = initialState(story);
  assert.match(scene(story, start).description, /The way is clear/);
  assert.equal(resolveProposal(story, start, action('move', 'south')).state.won, true);
  Object.assign(dunes.routes[0], { blockers: { if: { notCarrying: 'kite' }, text: 'Bring the kite.' } });
  assert.throws(() => initialState(story), /routes\.south\.blockers: expected a list/);
});
