import tram from '../../../adventures/classic/test/the-last-tram/adventure.json' with { type: 'json' };
import type { Adventure } from '../../../engine/classic/index.ts';

// Keep destructive experiments out of the playable adventure.
export function ravine(variant: 'ledge' | 'alternate' | 'fatal'): Adventure {
  const a = structuredClone(tram) as Adventure;
  const ledge = variant === 'ledge';
  a.objects.push({
    id: 'ravine', name: 'Ravine', startingLocation: 'platform', aliases: ['ravine', 'chasm'],
    examination: 'The far bank is well beyond throwing distance.',
  });
  if (ledge) {
    a.locations.push({
      id: 'ledge', name: 'Lower ledge', description: 'You are just below the platform.', details: [],
      routes: [{ id: 'up', label: 'Up to the platform', aliases: ['up'], to: 'platform' }],
    });
    a.locations.find((r) => r.id === 'platform')!.routes.push({
      id: 'down', label: 'Down to the ledge', aliases: ['down'], to: 'ledge',
    });
  }
  if (variant === 'alternate') {
    a.objectives[0].text = 'Get home from the tram station';
    a.locations.find(({ id }) => id === 'platform')!.details!.push({
      if: [{ offstage: 'token' }, { 'box.paid': false }], text: 'Walk home along the footpath from the platform.',
    });
    a.interactions.push({
      verb: 'walk', targetId: 'ravine', gmActionMeaning: 'Walk home.',
    });
    (a.endings ??= []).push({ outcome: 'win', after: 'walk', text: 'You take the footpath home.' });
  }
  if (variant === 'fatal') (a.endings ??= []).push({
    outcome: 'lose', after: 'toss', if: { offstage: 'token' }, text: 'That was your only fare. The last tram leaves without you.',
  });
  a.interactions.push({
    verb: 'toss', targetId: 'ravine',
    gmActionMeaning: 'Throw a held object into the ravine.',
    parameters: { item: { type: 'object', required: true } },
    blockers: [
      { if: { 'parameters.item': { '!=': 'token' } }, text: 'Keep that.' },
      { if: { notCarrying: 'token' }, text: 'You need the token.' },
    ],
    onSuccess: ledge ? 'Your token lands on a ledge below.' : 'Your token disappears into the gorge.',
    effect: {
      type: 'moveObject', objectId: 'parameters.item',
      to: ledge ? { location: 'ledge' } : { system: 'offstage' },
    },
  });
  return a;
}
