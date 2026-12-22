import type { Adventure, AdventureObject, Interaction } from './adventure.ts';

// Generated verbs participate in the same checked calls as story verbs. They
// never become authored IDs for endings or hints.
export type PlayInteraction = Interaction & { automaticPut?: true };

function deposits(action: Interaction, container: string) {
  const effects = action.effects ?? (action.effect ? [action.effect] : []);
  return effects.filter(e => e.type === 'moveObject').filter(e =>
    typeof e.to === 'object' && 'inside' in e.to && e.to.inside === container);
}

export function depositsInto(action: Interaction, container: string, item: string) {
  return deposits(action, container).some(e => e.objectId === item || e.objectId.startsWith('parameters.'));
}

export function acceptsDeposits(a: Adventure, target: AdventureObject) {
  // A locked deposit may use another verb or target. Never generate a way around it.
  return !!target.container && target.container.access !== 'never' &&
    !a.interactions.some(i => (i.targetId === target.id && i.verb === 'put') ||
      deposits(i, target.id).some(({ from, objectId }) => {
        // Returning a designated item from one-way storage is a withdrawal.
        // It must not disable the ordinary way to gather the item initially.
        const recovery = typeof from === 'object' && 'inside' in from && from.inside === i.targetId &&
          a.objects.find(o => o.id === from.inside)?.container?.access === 'depositOnly' &&
          a.objects.find(o => o.id === objectId)?.take?.into === target.id;
        return !recovery;
      }));
}

export function changesProperty(action: Interaction, property: string, value: boolean) {
  const effects = action.effects ?? (action.effect ? [action.effect] : []);
  return effects.some(e => e.type === 'set' && e.property === property &&
    (e.valueFrom !== undefined || e.value === value || (typeof e.value === 'object' && 'brnd' in e.value &&
      (value ? e.value.brnd > 0 : e.value.brnd < 100))));
}

export function playInteractions(a: Adventure): PlayInteraction[] {
  const actions: PlayInteraction[] = [...a.interactions];
  for (const object of a.objects) {
    const { id: target, container } = object;
    if (!container || container.access === 'never') continue;
    const lidStates = container.access === 'depositOnly' || container.access === 'always' ? [] : [true, false];
    for (const value of lidStates) {
      const verb = value ? 'open' : 'close';
      if (a.interactions.some(i => i.targetId === target && (i.verb === verb || changesProperty(i, 'open', value)))) continue;
      const state = value ? 'open' : 'closed';
      actions.push({
        verb, targetId: target,
        gmActionMeaning: value ? 'Lift the lid.' : 'Close the lid.',
        blockers: [{ if: { [`${target}.open`]: value }, text: `The lid is already ${state}.` }],
        effect: { type: 'set', property: 'open', value },
        onSuccess: value ? 'The lid swings open.' : 'The lid closes.',
      });
    }
    if (acceptsDeposits(a, object)) actions.push({
      verb: 'put', targetId: target, automaticPut: true,
      gmActionMeaning: 'Put one item inside, including a transfer from an open carried container. Supply targetId and parameters.item.',
      parameters: { item: { type: 'object', required: true, gmInputGuidance: 'The object to put inside.' } },
      effect: { type: 'moveObject', objectId: 'parameters.item', to: { inside: target } },
      onSuccess: container.onSuccess ?? 'You put it inside.',
    });
  }
  return actions;
}
