import type { Adventure, AdventureObject, Interaction } from './adventure.ts';

// Generated verbs participate in the same checked calls as story verbs. They
// never become authored IDs for endings, hints, or storage predicates.
export type PlayInteraction = Interaction & { automaticPut?: true };

export function recipient(a: Adventure, id: string) {
  return a.interactions.some(i => i.targetId === id && i.effect?.type === 'store' && !i.effect.landing);
}

export function acceptsDeposits(a: Adventure, target: AdventureObject) {
  return !!target.container && target.container.access !== 'never' &&
    !a.interactions.some(i => i.targetId === target.id && (i.verb === 'put' || i.effect?.type === 'store'));
}

export function changesProperty(action: Interaction, property: string, value: boolean) {
  const effects = action.effects ?? (action.effect ? [action.effect] : []);
  return effects.some(e => e.type === 'set' && e.property === property && (e.valueFrom !== undefined || e.value === value));
}

export function consumes(action: Interaction) {
  return action.effects?.find(e => e.type === 'consume');
}

export function takesItem(action: PlayInteraction) {
  return action.automaticPut || action.effect?.type === 'store' || consumes(action) !== undefined;
}

export function playInteractions(a: Adventure): PlayInteraction[] {
  const containers = a.objects.filter(o => o.container && o.container.access !== 'never');
  if (!containers.length) return a.interactions;
  const actions: PlayInteraction[] = [...a.interactions];
  for (const object of containers) {
    const { id: target } = object;
    for (const value of [true, false]) {
      const verb = value ? 'open' : 'close';
      if (a.interactions.some(i => i.targetId === target && (i.verb === verb || changesProperty(i, 'open', value)))) continue;
      const state = value ? 'open' : 'closed';
      actions.push({
        verb, targetId: target, aliases: [verb],
        gmActionMeaning: value ? 'Lift the lid.' : 'Close the lid.',
        blockers: [{ if: { [`${target}.open`]: value }, text: `The lid is already ${state}.` }],
        effect: { type: 'set', property: 'open', value },
        onSuccess: value ? 'The lid swings open.' : 'The lid closes.',
      });
    }
    if (acceptsDeposits(a, object)) actions.push({
      verb: 'put', targetId: target, aliases: ['put', 'add'], automaticPut: true,
      gmActionMeaning: 'Put one carried item inside. Supply both targetId and item.',
    });
  }
  return actions;
}
