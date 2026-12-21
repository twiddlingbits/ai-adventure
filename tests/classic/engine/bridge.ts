import { readFileSync } from 'node:fs';
import type { Adventure } from '../../../engine/classic/index.ts';
import { conditionList } from '../../../engine/classic/format/adventure.ts';

export function bridge(): Adventure {
  return JSON.parse(readFileSync(new URL('../../../adventures/classic/test/toll-bridge/adventure.json', import.meta.url), 'utf8'));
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
  const foods = ['meat', 'ration'];
  feed.parameters!.item.inferFromInventory = foods;
  feed.blockers = [
    { if: { 'dog.fed': true }, text: 'The dog has had its lunch.' },
    { if: { 'parameters.item': { notIn: foods } }, text: 'The dog turns away.' },
    ...foods.map(food => ({
      if: [{ 'parameters.item': food }, { notCarrying: food }],
      text: 'You have no such food in hand.',
    })),
  ];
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
    onTurnStepEnd: [{ if: { at: 'bridge' }, effect: { type: 'decrement', property: 'ticks' } }],
    onPropertyChange: [{ if: { 'clock.ticks': { becomes: 0 } }, text: 'The clock stops.' }],
  });
  const drink = a.interactions.find((i) => i.verb === 'drink')!;
  drink.blockers!.find(rule =>
    conditionList(rule.if).some(condition => 'notCarrying' in condition))!.failureEvent = 'You rattle the shelf.';
  return a;
}
