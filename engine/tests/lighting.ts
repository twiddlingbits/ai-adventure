import type { Adventure } from '../index.ts';
import type { AdventureObject, Interaction } from '../format/adventure.ts';

// Test definitions only. Both locations rely on ordinary checked operations.
const location: Adventure = {
  formatVersion: 9,
  id: 'workshop',
  contentVersion: 1,
  title: 'The workshop',
  mode: 'Classic',
  premise: 'You have entered a windowless room.',
  voice: 'Be direct.',
  startingLocation: 'workshop',
  locations: [
    {
      id: 'workshop',
      name: 'Workshop',
      description: 'You are in a windowless workshop.',
      dark: 'It is too dark to see.',
      details: [{ text: 'A brass latch glints on the north wall.' }],
      routes: [],
    },
  ],
  objectives: { start: 'Look around the workshop', when: [], won: 'Done' },
  objects: [
    {
      id: 'latch',
      name: 'Brass latch',
      aliases: ['latch'],
      startingLocation: 'workshop',
      examination: 'It is a tiny brass latch.',
      discovery: [{ text: 'You saw a latch on the north wall.' }],
    },
  ],
  counters: [],
  interactions: [],
};

function object(id: string, name: string): AdventureObject {
  return {
    id,
    name,
    startingLocation: 'workshop',
    aliases: [],
    examination: `You inspect the ${id}.`,
    touch: `You can feel the ${id}.`,
  };
}
function action(
  id: string,
  target: string,
  label: string,
  effect: Interaction['effect'],
  blockers: Interaction['blockers'] = [],
): Interaction {
  return { id, target, choiceText: label, aliases: [label], actionDescription: label, blockers, effect };
}

const inserted = { item: 'battery', inside: 'flashlight' };
export const flashlight: Adventure = {
  ...location,
  id: 'flashlight',
  objects: [
    ...location.objects,
    {
      ...object('flashlight', 'Flashlight'),
      portable: true,
      properties: { on: false },
      givesLightIf: [inserted, { 'flashlight.on': true }],
    },
    { ...object('battery', 'Battery'), portable: true },
  ],
  interactions: [
    action('insert', 'flashlight', 'insert', {
      type: 'store',
      item: 'battery',
      missing: 'You need a battery.',
      rejected: 'That does not fit.',
      success: 'The battery clicks into place.',
    }),
    action('remove', 'flashlight', 'remove battery', {
      type: 'remove',
      item: 'battery',
      success: 'You remove the battery.',
    }),
    action('on', 'flashlight', 'turn on', { type: 'set', property: 'on', value: true, success: 'A narrow beam shines out.' }, [
      { if: [{ item: 'battery', notInside: 'flashlight' }], text: 'The switch springs back. The room stays dark.' },
    ]),
    action('off', 'flashlight', 'turn off', { type: 'set', property: 'on', value: false, success: 'The flashlight goes out.' }),
  ],
};

export const chest: Adventure = {
  ...location,
  id: 'glowing-chest',
  locations: [
    {
      ...location.locations[0],
      dark: 'The chest is closed. Its glow is gone.',
      details: [
        { if: [{ 'chest.open': true }], text: 'An open chest glows faintly.' },
        { if: [{ 'chest.open': false }], text: 'The chest is closed.' },
        { if: [{ 'lamp.on': true }], text: 'Your lamp illuminates the room.' },
        ...location.locations[0].details,
      ],
    },
  ],
  objects: [
    ...location.objects,
    {
      ...object('chest', 'Chest'),
      touch: 'You are beside the chest and can feel the lid.',
      properties: { open: true },
      givesLightIf: [{ 'chest.open': true }],
    },
    { ...object('lamp', 'Lamp'), properties: { on: false }, givesLightIf: [{ 'lamp.on': true }] },
  ],
  interactions: [
    action('close', 'chest', 'close chest', { type: 'set', property: 'open', value: false, success: 'You close the lid.' }),
    action('open', 'chest', 'open chest', { type: 'set', property: 'open', value: true, success: 'The lid opens.' }),
    action('light', 'lamp', 'light lamp', { type: 'set', property: 'on', value: true, success: 'A flame catches.' }),
  ],
};
