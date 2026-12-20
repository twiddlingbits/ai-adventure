import type { Adventure } from '../index.ts';
import type { AdventureObject, Interaction } from '../format/adventure.ts';

// Test definitions only. Both locations rely on ordinary checked operations.
const location: Adventure = {
  formatVersion: 4,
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
  requires: Interaction['requires'] = [],
): Interaction {
  return { id, target, choiceText: label, aliases: [label], actionDescription: label, requires, effect };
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
      switch: false,
      givesLightIf: [inserted, { switched: 'flashlight' }],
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
    action('on', 'flashlight', 'turn on', { type: 'switch', value: true, success: 'A narrow beam shines out.' }, [
      { if: [inserted], otherwise: 'The switch springs back. The room stays dark.' },
    ]),
    action('off', 'flashlight', 'turn off', { type: 'switch', value: false, success: 'The flashlight goes out.' }),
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
        { if: [{ switched: 'chest' }], text: 'An open chest glows faintly.' },
        { if: [{ switched: 'chest', not: true }], text: 'The chest is closed.' },
        { if: [{ switched: 'lamp' }], text: 'Your lamp illuminates the room.' },
        ...location.locations[0].details,
      ],
    },
  ],
  objects: [
    ...location.objects,
    {
      ...object('chest', 'Chest'),
      touch: 'You are beside the chest and can feel the lid.',
      switch: true,
      givesLightIf: [{ switched: 'chest' }],
    },
    { ...object('lamp', 'Lamp'), switch: false, givesLightIf: [{ switched: 'lamp' }] },
  ],
  interactions: [
    action('close', 'chest', 'close chest', { type: 'switch', value: false, success: 'You close the lid.' }),
    action('open', 'chest', 'open chest', { type: 'switch', value: true, success: 'The lid opens.' }),
    action('light', 'lamp', 'light lamp', { type: 'switch', value: true, success: 'A flame catches.' }),
  ],
};
