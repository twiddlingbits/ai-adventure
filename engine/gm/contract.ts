import { standard, type Adventure } from '../format/adventure.ts';

export interface Scene {
  location: string;
  description: string;
  exits: string[];
  inventory: string[];
  objective: string;
  won: boolean;
}

export interface Action {
  kind: 'action';
  verb: string;
  target?: string;
  item?: string;
  count?: number;
}

export type Proposal =
  | Action
  | { kind: 'question'; target?: string; topic?: 'inspect' | 'possibility' | 'general' | 'visibility' }
  | { kind: 'clarify'; options: Action[] }
  | { kind: 'unsupported' }
  | { kind: 'cancel' };

export interface Briefing {
  premise: string;
  voice: string;
  mode: 'Classic';
  scene: Scene;
  objects: { id: string; name: string; aliases: string[]; portable: boolean; status?: string }[];
  actions: {
    id: string;
    label: string;
    meaning: string;
    aliases: string[];
    target?: string;
    argument?: 'item' | 'count';
    available: boolean;
  }[];
  visit: number;
  routes: { id: string; label: string; aliases: string[] }[];
  focus: string | null;
  knownClues: string[];
  pending: Action[];
}

export interface InterpretationInput {
  text: string;
  briefing: Briefing;
}

export interface NarrationInput {
  banter?: { voice: string; prefix: string; fallback: string };
  conversational?: boolean;
  text: string;
  briefing: Briefing;
  consequence: string;
  action: string;
  outcome: 'succeeded' | 'blocked' | 'observed' | 'clarify' | 'cancelled' | 'no_action';
  facts: { changed: string[]; unchanged: string[] };
}

export interface GameMaster {
  interpret(input: InterpretationInput): Promise<unknown>;
  narrate?(input: NarrationInput): Promise<unknown>;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function isAction(a: Adventure, value: unknown): value is Action {
  if (!record(value) || value.kind !== 'action') return false;
  const custom = a.interactions.find((action) => action.id === value.verb);
  const known = (id: unknown) => a.objects.some((object) => object.id === id);
  return (
    (custom !== undefined || standard.some((verb) => verb === value.verb)) &&
    (value.target === undefined ||
      (value.verb === 'move'
        ? a.rooms.some((room) => room.routes.some((exit) => exit.id === value.target))
        : value.verb !== 'look' && known(value.target))) &&
    hasKeys(value, ['kind', 'verb', 'target', 'item', 'count']) &&
    (value.item === undefined || (custom?.effect.type === 'store' && known(value.item))) &&
    (value.count === undefined ||
      (custom?.effect.type === 'advance' &&
        typeof value.count === 'number' &&
        Number.isSafeInteger(value.count) &&
        value.count > 0))
  );
}

export function validateProposal(a: Adventure, value: unknown): Proposal {
  if (isAction(a, value)) return value;
  if (record(value)) {
    switch (value.kind) {
      case 'question':
        if (
          hasKeys(value, ['kind', 'target', 'topic']) &&
          (value.target === undefined || a.objects.some((object) => object.id === value.target)) &&
          [undefined, 'inspect', 'possibility', 'general', 'visibility'].includes(value.topic as string | undefined)
        ) {
          return value as Proposal;
        }
        break;
      case 'clarify':
        if (
          hasKeys(value, ['kind', 'options']) &&
          Array.isArray(value.options) &&
          value.options.length >= 2 &&
          value.options.length <= 3 &&
          value.options.every((option): option is Action => isAction(a, option)) &&
          new Set(
            value.options.map((option) => JSON.stringify([option.verb, option.target, option.item, option.count])),
          ).size === value.options.length
        ) {
          return { kind: 'clarify', options: value.options };
        }
        break;
      case 'unsupported':
      case 'cancel':
        if (hasKeys(value, ['kind'])) return { kind: value.kind };
    }
  }
  throw Object.assign(new Error('The Game Master returned an invalid interpretation.'), { name: 'InvalidProposal' });
}
