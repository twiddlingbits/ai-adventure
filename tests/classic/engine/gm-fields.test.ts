import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, type Adventure, type NarrationInput } from '../../../engine/classic/index.ts';
import { validateAdventure } from '../../../engine/classic/format/adventure.ts';
import { action } from './operations.ts';

function draft(): Adventure {
  return {
    formatVersion: 26, contentVersion: 1, id: 'signal-box', title: 'Signal Box', mode: 'Classic',
    startingLocation: 'hall', premise: 'Find the sleeper car.', gmVoice: 'Brief and observant.',
    gameMasterName: 'The Conductor',
    objectives: [{ id: 'find-car', text: 'Find the sleeper car.' }],
    locations: [
      {
        id: 'hall', name: 'Hall', description: 'A narrow hall.', properties: { signaled: false },
        gmNarrationGuidance: 'Keep the hall quiet.',
        onTurnStepEnd: [{
          effect: { type: 'set', property: 'signaled', value: true }, text: 'A bell sounds.',
          gmNarrationGuidance: 'The bell is distant.',
        }],
        routes: [{
          id: 'east', to: 'platform', label: 'East to the platform', aliases: ['east'],
          gmNarrationGuidance: 'Let the footsteps slow.',
        }],
      },
      { id: 'platform', name: 'Platform', description: 'An empty platform.', routes: [] },
    ],
    objects: [{
      id: 'switch', name: 'Signal switch', startingLocation: 'hall', aliases: ['switch'],
      properties: { on: false }, examination: 'An iron toggle.', gmNarrationGuidance: 'Its handle is cold.',
    }],
    interactions: [
      {
        verb: 'signal', targetId: 'switch',
        gmActionMeaning: 'Throw the switch to send a signal.', gmNarrationGuidance: 'The lever moves stiffly.',
        parameters: { force: { type: 'boolean', default: false, gmInputGuidance: 'Use true for a hard pull.' } },
        effect: { type: 'set', property: 'on', value: true }, onSuccess: 'The signal lights.',
      },
      {
        verb: 'decode', targetId: 'switch', gmActionMeaning: 'Decode the engraved mark.',
        effect: { type: 'discover', text: 'The last train waits.', gmNarrationGuidance: 'Paraphrase the message.' },
      },
    ],
  };
}

test('format 26 Game Master fields reach the established briefing and narration fields', async () => {
  const story = draft();
  const start = initialState(story);
  const view = briefing(story, start);
  assert.equal(view.voice, 'Brief and observant.');
  assert.equal(view.gameMasterName, 'The Conductor');
  const offered = view.actions.find(({ verb }) => verb === 'signal')!;
  assert.deepEqual(view.routes[0].aliases, ['east']);
  assert.deepEqual(view.objects[0].aliases, ['switch']);
  assert.ok(!Object.hasOwn(offered, 'aliases'));
  assert.ok(!Object.hasOwn(offered, 'label'));
  assert.equal(offered.meaning, 'Throw the switch to send a signal.');
  assert.equal(offered.parameters?.force.gmInputGuidance, 'Use true for a hard pull.');
  assert.ok(!Object.hasOwn(view, 'gmVoice'));
  assert.ok(!Object.hasOwn(offered, 'gmActionMeaning'));

  const signal = resolveProposal(story, start, action('signal', 'switch'));
  assert.deepEqual(signal.guidance, [
    'Keep the hall quiet.', 'Its handle is cold.', 'The lever moves stiffly.', 'The bell is distant.',
  ]);
  assert.doesNotMatch(signal.reply, /handle is cold|moves stiffly|bell is distant/);
  const decoded = resolveProposal(story, signal.state, action('decode', 'switch'));
  assert.deepEqual(decoded.discovery, { observation: 'The last train waits.', guidance: 'Paraphrase the message.' });

  const heard: NarrationInput[] = [];
  const moved = await play(story, start, 'east', {
    async narrate(input) {
      heard.push(input);
      return { outcome: input.outcome, line: '' };
    },
  });
  assert.equal(moved.state.location, 'platform');
  assert.equal(heard.length, 1);
  assert.equal(heard[0].briefing.voice, view.voice);
  assert.ok(!Object.hasOwn(heard[0], 'banter'));
  assert.deepEqual(heard[0].guidance, ['The bell is distant.', 'Let the footsteps slow.']);
  assert.doesNotMatch(moved.reply, /bell is distant|footsteps slow/);
});

test('retired question topics and narration flags cannot change the ruling', async () => {
  const story = draft();
  const start = initialState(story);
  assert.throws(() => resolveProposal(story, start, {
    kind: 'question', topic: 'possibility', target: 'switch',
  }), /invalid interpretation/);
  const expected = await play(story, start, 'east', {});
  let fallbacks = 0;
  const result = await play(story, start, 'east', {
    async narrate(input) { return { outcome: input.outcome, line: 'A voice answers.', spoken: true }; },
    onFallback() { fallbacks++; },
  });
  assert.equal(fallbacks, 1);
  assert.deepEqual(result, expected);
});

test('format 26 rejects legacy Game Master spelling at its author path', () => {
  const invalid: [(story: Adventure) => object, string, string][] = [
    [story => story, 'story', 'voice'],
    [story => story.interactions[0], 'interactions.signal', 'choiceText'],
    [story => story.interactions[0], 'interactions.signal', 'actionDescription'],
    [story => story.interactions[0].parameters!.force, 'interactions.signal.parameters.force', 'inputGuidance'],
    [story => story.interactions[0], 'interactions.signal', 'guidance'],
    [story => story.interactions[1].effect!, 'interactions.decode.effect', 'guidance'],
    [story => story.objects[0], 'objects.switch', 'guidance'],
    [story => story.locations[0], 'locations.hall', 'guidance'],
    [story => story.locations[0].routes[0], 'locations.hall.routes.east', 'guidance'],
    [story => story.locations[0].onTurnStepEnd![0], 'locations.hall.onTurnStepEnd[0]', 'guidance'],
  ];
  for (const [select, path, field] of invalid) {
    const story = draft();
    Object.assign(select(story), { [field]: 'Retired spelling.' });
    assert.throws(() => validateAdventure(story), (error: Error) =>
      error.message.startsWith('Invalid adventure at ' + path + '.' + field + ': unknown field'));
  }
  assert.throws(() => validateAdventure(Object.assign(draft(), { formatVersion: 20 })), /formatVersion: expected format 26/);
});
