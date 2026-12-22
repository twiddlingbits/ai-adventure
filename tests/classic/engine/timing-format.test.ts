import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import { timingPhases, validateAdventure, type Adventure } from '../../../engine/classic/format/adventure.ts';
import { declaration, matchesProperty } from '../../../engine/classic/format/properties.ts';

function draft() {
  const story = { ...structuredClone(starter), formatVersion: 27 } as Adventure;
  const garden = story.locations.find(location => location.id === 'garden')!;
  const dunes = story.locations.find(location => location.id === 'dunes')!;
  const gate = story.objects.find(object => object.id === 'gate')!;
  const opening = story.interactions.find(interaction => interaction.verb === 'open')!;
  const pressure = { initial: 2, max: 4, threshold: 3, label: 'pressure' };
  garden.properties = { pressure, alarm: false };
  gate.properties!.attempts = { initial: 0, max: 4 };
  story.player = { properties: { focus: 2 } };
  return { story, garden, dunes, gate, opening };
}

function rejects(story: Adventure, field: string) {
  assert.throws(() => validateAdventure(story), (error: Error) =>
    error.message.startsWith('Invalid adventure at ' + field + ':'));
}

test('locations declare gauges and use the same property paths as the player and objects', () => {
  const { story, garden, gate, opening } = draft();
  for (const phase of timingPhases) {
    garden[phase] = [
      { if: { at: 'garden' }, effect: { type: 'increment', property: 'pressure', amount: 1 } },
      { effect: { type: 'decrement', property: 'garden.pressure', amount: 1 } },
    ];
    gate[phase] = [{ effect: { type: 'increment', property: 'attempts', amount: 1 } }];
    story.player![phase] = [{ effect: { type: 'decrement', property: 'focus' } }];
  }
  garden.onEnter = [{ effect: { type: 'decrement', property: 'garden.pressure', amount: 1 }, text: 'Air hisses.' }];
  garden.onPropertyChange = [{
    if: { 'garden.pressure': { becomes: 3 } }, effect: { type: 'set', property: 'alarm', value: true },
  }];
  opening.parameters = { pressure: { type: 'integer', min: 0, max: 4, required: true } };
  delete opening.effect;
  opening.effects = [
    { type: 'set', property: 'open', value: true },
    { type: 'set', property: 'garden.pressure', valueFrom: 'parameters.pressure' },
  ];
  opening.onSuccess = [
    { if: { 'garden.pressure': { crosses: 'threshold' } }, text: 'The pressure rises.' },
    { text: 'You adjust the valve.' },
  ];
  story.interactions.push({
    verb: 'vent', targetId: gate.id, gmActionMeaning: 'Open the vent.',
    effect: { type: 'decrement', property: 'garden.pressure' }, onSuccess: 'Air hisses.',
  });
  validateAdventure(story);
  assert.deepEqual(declaration(story, 'garden.pressure'), { initial: 2, max: 4, threshold: 3, label: 'pressure' });
  assert.equal(declaration(story, 'gate.open'), false);
  assert.equal(declaration(story, 'player.focus'), 2);
  assert.equal(matchesProperty(story, 'garden.pressure', 3, { crosses: 'threshold' }, 2), true);
});

test('a timing phase rejects overlapping writers across locations and live owners', () => {
  for (const phase of timingPhases) {
    let { story, garden, dunes, gate } = draft();
    garden[phase] = [{ if: { at: 'garden' }, effect: { type: 'set', property: 'pressure', value: 2 } }];
    dunes[phase] = [{ if: { notAt: 'garden' }, effect: { type: 'decrement', property: 'garden.pressure', amount: 1 } }];
    rejects(story, 'locations.garden.' + phase + '[0].effect.property');

    ({ story, garden, gate } = draft());
    garden[phase] = [{ effect: { type: 'increment', property: 'gate.attempts', amount: 1 } }];
    gate[phase] = [{ if: { at: 'dunes' }, effect: { type: 'increment', property: 'attempts', amount: 1 } }];
    rejects(story, 'objects.gate.' + phase + '[0].effect.property');

    ({ story, garden } = draft());
    garden[phase] = [{ effect: { type: 'set', property: 'player.focus', value: 2 } }];
    story.player![phase] = [{ effect: { type: 'decrement', property: 'focus' } }];
    rejects(story, 'player.' + phase + '[0].effect.property');
  }
});

test('location owners and qualified writes reject ambiguous or invalid declarations', () => {
  for (const id of ['player', 'parameters', 'gate']) {
    const { story } = draft();
    story.locations.push({
      id, name: 'Workshop', description: 'A workshop.', routes: [], properties: { pressure: 2 },
    });
    rejects(story, 'locations.' + id + '.id');
  }
  const { story, garden, opening } = draft();
  opening.effect = { type: 'set', property: 'garden.pressure', value: 5 };
  rejects(story, 'interactions.open.effect.value');
  opening.effect = { type: 'set', property: 'garden.absent', value: 1 };
  rejects(story, 'interactions.open.effect.property');
  opening.effect = { type: 'set', property: 'gate.open', value: true };
  rejects(story, 'interactions.open.effect.property');
  opening.effect = { type: 'set', property: 'open', value: true };
  garden.onPropertyChange = [{ if: { 'gate.open': { becomes: true } }, text: 'The valve opens.' }];
  rejects(story, 'locations.garden.onPropertyChange[0].if.gate.open.becomes');

  // A place with no properties can share an ID with an object, but local
  // shorthands in its timing rules must not silently write to that object.
  delete garden.onPropertyChange;
  story.locations.push({
    id: 'gate', name: 'Gate path', description: 'A narrow path.', routes: [],
    onTurnEnd: [{ effect: { type: 'set', property: 'open', value: false } }],
  });
  rejects(story, 'locations.gate.onTurnEnd[0].effect.property');
});

test('timing rule diagnostics enforce fixed effects, text, and phase-specific movement', () => {
  const { story, garden } = draft();
  const rules: NonNullable<Adventure['locations'][number]['onTurnStepEnd']> = [
    { effect: { type: 'movePlayer', to: 'dunes' }, text: 'You slide away.' },
  ];
  garden.onTurnStepEnd = rules;
  validateAdventure(story);
  delete rules[0].text;
  rejects(story, 'locations.garden.onTurnStepEnd[0].text');
  delete garden.onTurnStepEnd;
  for (const phase of ['onTurnStart', 'onTurnEnd'] as const) {
    Object.assign(garden, { [phase]: [{ effect: { type: 'movePlayer', to: 'dunes' }, text: 'You slide away.' }] });
    rejects(story, 'locations.garden.' + phase + '[0].effect.type');
    Object.assign(garden, { [phase]: [{
      effect: { type: 'set', property: 'pressure', value: 2 }, text: 'The valve opens.', interrupt: false,
    }] });
    rejects(story, 'locations.garden.' + phase + '[0].interrupt');
    garden[phase] = [{ effect: { type: 'set', property: 'pressure', value: 2 }, gmNarrationGuidance: 'Read aloud.' }];
    rejects(story, 'locations.garden.' + phase + '[0].text');
    delete garden[phase];
  }
  garden.onTurnEnd = [{ effect: { type: 'decrement', property: 'pressure', amount: 0 } }];
  rejects(story, 'locations.garden.onTurnEnd[0].effect.amount');
  delete garden.onTurnEnd;
  garden.onEnter = [{ effect: { type: 'set', property: 'pressure', value: 2 }, text: 'Air hisses.' }];
  rejects(story, 'locations.garden.onEnter[0].effect.property');
  delete garden.onEnter;
  story.player!.onTurnEnd = [{ effect: { type: 'decrement', property: 'player.focus' } }];
  rejects(story, 'player.onTurnEnd[0].effect.property');
  rejects(Object.assign(story, { formatVersion: 20 }), 'formatVersion');
});
