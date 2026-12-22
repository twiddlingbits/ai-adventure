import type { Adventure } from '../../../engine/classic/index.ts';
import type { AdventureObject, Interaction } from '../../../engine/classic/format/adventure.ts';

// Test definitions only. Both locations rely on ordinary checked operations.
const location: Adventure = {
  formatVersion: 27,
  id: 'workshop',
  contentVersion: 1,
  title: 'The workshop',
  mode: 'Classic',
  premise: 'You have entered a windowless room.',
  gmVoice: 'Be direct.',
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
  objectives: [{ id: 'workshop', text: 'Look around the workshop', won: 'Done' }],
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
  verb: string,
  targetId: string,
  label: string,
  effect: Interaction['effect'],
  onSuccess: string,
  blockers: Interaction['blockers'] = [],
): Interaction {
  return { verb, targetId, gmActionMeaning: label, blockers, effect, onSuccess };
}

const inserted = { item: 'battery', inside: 'flashlight' };
export const flashlight: Adventure = {
  ...location,
  id: 'flashlight',
  objects: [
    ...location.objects,
    {
      ...object('flashlight', 'Work light'),
      portable: true, container: { access: 'depositOnly', capacity: 1, accepts: ['battery'] },
      properties: { on: false },
      givesLightIf: [inserted, { 'flashlight.on': true }],
    },
    { ...object('battery', 'Battery'), portable: true },
  ],
  interactions: [
    {
      ...action('insert', 'flashlight', 'insert', {
        type: 'moveObject', objectId: 'parameters.item', to: { inside: 'flashlight' },
      }, 'The battery clicks into place.', [
        { if: { 'parameters.item': { '!=': 'battery' } }, text: 'That does not fit.' },
        { if: { notCarrying: 'battery' }, text: 'You need a battery.' },
      ]),
      parameters: { item: { type: 'object', required: true } },
    },
    action('remove', 'flashlight', 'remove battery', {
      type: 'moveObject', objectId: 'battery', from: { inside: 'flashlight' }, to: { system: 'inventory' },
    }, 'You remove the battery.'),
    action('on', 'flashlight', 'turn on', { type: 'set', property: 'on', value: true }, 'A narrow beam shines out.', [
      { if: [{ item: 'battery', notInside: 'flashlight' }], text: 'The switch springs back. The room stays dark.' },
    ]),
    action('off', 'flashlight', 'turn off', { type: 'set', property: 'on', value: false }, 'The flashlight goes out.'),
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
    action('close', 'chest', 'close chest', { type: 'set', property: 'open', value: false }, 'You close the lid.'),
    action('open', 'chest', 'open chest', { type: 'set', property: 'open', value: true }, 'The lid opens.'),
    action('light', 'lamp', 'light lamp', { type: 'set', property: 'on', value: true }, 'A flame catches.'),
  ],
};
