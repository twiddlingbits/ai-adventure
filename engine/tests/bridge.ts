import { readFileSync } from 'node:fs';
import type { Adventure } from '../index.ts';
import { conditionList } from '../format/adventure.ts';

export function bridge(): Adventure {
  return JSON.parse(readFileSync(new URL('../../adventures/test/toll-bridge/adventure.json', import.meta.url), 'utf8'));
}

// A second valuable food changes who should choose the toll.
export function twoFoods() {
  const a = bridge();
  a.objects.push({
    id: 'ration',
    startingLocation: 'approach',
    name: 'Healing ration',
    aliases: ['ration'],
    portable: true,
    descriptions: [{ if: { unmoved: 'ration' }, text: 'A single healing ration lies beside the counter.' }],
    examination: 'Your last healing ration.',
  });
  const feed = a.interactions.find((i) => i.verb === 'feed')!;
  if (feed.effect?.type !== 'store') throw new Error('Missing offer');
  feed.effect.item = ['meat', 'ration'];
  // The same dog accepts either toll only once.
  const paid = { stored: feed.verb };
  const unpaid = { notStored: feed.verb };
  feed.blockers = [{ if: [paid], text: 'The dog has had its lunch.' }];
  const location = a.locations[0];
  location.details![0].if = [unpaid];
  location.details![1].if = [paid];
  location.routes[0].visibleIf = [paid];
  const main = a.objectives[0];
  if (main.optional) throw new Error('Missing main objective');
  main.when![1].if = [paid];
  return a;
}

export function costlyDrink() {
  const a = bridge();
  a.objects.push({
    id: 'clock',
    startingLocation: 'bridge',
    name: 'Clock',
    aliases: ['clock'],
    properties: { ticks: { initial: 10, max: 10, label: 'ticks' } },
    descriptions: [{ text: 'A clock ticks in the booth.' }],
    examination: 'A hand sweeps around the dial.',
    onStep: [{ locations: ['bridge'], effect: { type: 'decrement', property: 'ticks' } }],
    onChange: [{ if: { 'clock.ticks': { becomes: 0 } }, text: 'The clock stops.' }],
  });
  const drink = a.interactions.find((i) => i.verb === 'drink')!;
  drink.cost = 1;
  drink.blockers!.find(rule =>
    conditionList(rule.if).some(condition => 'notCarrying' in condition))!.failureEvent = 'You rattle the shelf.';
  return a;
}
