import type { Adventure, AdventureObject, Interaction } from './adventure.ts';

// Generated verbs participate in the same checked calls as story verbs. They
// never become authored IDs for endings or hints.
export type PlayInteraction = Interaction & { automaticPut?: true };

export function depositsInto(action: Interaction, container: string, item?: string) {
  const effects = action.effects ?? (action.effect ? [action.effect] : []);
  return effects.some(e => e.type === 'moveObject' && typeof e.to === 'object' && 'inside' in e.to &&
    e.to.inside === container && (!item || e.objectId === item || e.objectId.startsWith('parameters.')));
}

export function acceptsDeposits(a: Adventure, target: AdventureObject) {
  // A locked deposit may use another verb or target. Never generate a way around it.
  return !!target.container && target.container.access !== 'never' &&
    !a.interactions.some(i => (i.targetId === target.id && i.verb === 'put') || depositsInto(i, target.id));
}

export function changesProperty(action: Interaction, property: string, value: boolean) {
  const effects = action.effects ?? (action.effect ? [action.effect] : []);
  return effects.some(e => e.type === 'set' && e.property === property && (e.valueFrom !== undefined || e.value === value));
}

export function playInteractions(a: Adventure): PlayInteraction[] {
  const actions: PlayInteraction[] = [...a.interactions];
  for (const object of a.objects) {
    const { id: target, container } = object;
    if (!container || container.access === 'never') continue;
    const lidStates = container.access === 'depositOnly' ? [] : [true, false];
    for (const value of lidStates) {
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
      gmActionMeaning: 'Put one carried item inside. Supply both targetId and parameters.item.',
      parameters: { item: { type: 'object', required: true, gmInputGuidance: 'The carried object to put inside.' } },
      effect: { type: 'moveObject', objectId: 'parameters.item', to: { inside: target } },
      onSuccess: container.onSuccess ?? 'You put it inside.',
    });
  }
  return actions;
}
