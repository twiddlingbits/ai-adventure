import type { Verb } from '../format/adventure.ts';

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
  verb: Verb;
  target?: string;
  item?: string;
  count?: number;
}

export type Proposal = Action | { kind: 'question'; target?: string; topic?: 'inspect' | 'possibility' | 'general' } |
  { kind: 'clarify'; options: Action[] } | { kind: 'unsupported' } | { kind: 'cancel' };

export interface Briefing {
  premise: string;
  voice: string;
  mode: 'Classic';
  scene: Scene;
  objects: { id: string; name: string; aliases: string[]; actions: Verb[] }[];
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
  action: Verb | Exclude<Proposal['kind'], 'action'>;
  outcome: 'succeeded' | 'blocked' | 'observed' | 'clarify' | 'cancelled' | 'no_action';
  facts: { fareHeld: boolean; farePaid: boolean; arrived: boolean; canBoard: boolean };
}

export interface GameMaster {
  interpret(input: InterpretationInput): Promise<unknown>;
  narrate?(input: NarrationInput): Promise<unknown>;
}

const verbs = new Set<string>(['look', 'examine', 'take', 'drop', 'move', 'insert', 'ring', 'board']);

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalId(value: unknown): boolean {
  return value === undefined || typeof value === 'string' && value.length > 0 && value.length <= 80;
}

function hasKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}

function isAction(value: unknown): value is Action {
  return record(value) && value.kind === 'action' && typeof value.verb === 'string' && verbs.has(value.verb) &&
    hasKeys(value, ['kind', 'verb', 'target', 'item', 'count']) && optionalId(value.target) &&
    (value.item === undefined || value.verb === 'insert' && optionalId(value.item)) &&
    (value.count === undefined || value.verb === 'ring' && typeof value.count === 'number' &&
      Number.isSafeInteger(value.count) && value.count > 0);
}

export function validateProposal(value: unknown): Proposal {
  if (isAction(value)) return value;
  if (record(value)) {
    switch (value.kind) {
      case 'question':
        if (hasKeys(value, ['kind', 'target', 'topic']) && optionalId(value.target) &&
            [undefined, 'inspect', 'possibility', 'general'].includes(value.topic as string | undefined)) {
          return value as Proposal;
        }
        break;
      case 'clarify':
        if (hasKeys(value, ['kind', 'options']) && Array.isArray(value.options) &&
            value.options.length >= 2 && value.options.length <= 3 && value.options.every(isAction) &&
            new Set(value.options.map(option => JSON.stringify([option.verb, option.target, option.item, option.count]))).size === value.options.length) {
          return { kind: 'clarify', options: value.options };
        }
        break;
      case 'unsupported':
      case 'cancel':
        if (hasKeys(value, ['kind'])) return { kind: value.kind };
    }
  }
  throw new Error('The Game Master returned an invalid interpretation.');
}
