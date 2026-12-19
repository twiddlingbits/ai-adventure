import { standard, type Adventure, type Beat, type Discovery } from '../format/adventure.ts';

export const maxActions = 5;

export interface Scene {
  location: string;
  description: string;
  exits: string[];
  inventory: string[];
  objective: string;
  won: boolean;
  lost?: boolean;
  score?: number;
  quest?: {
    title: string;
    status: 'active' | 'paused' | 'abandoned' | 'completed' | 'unfinished';
    objective: string;
  };
}

export interface Action {
  kind: 'action';
  verb: string;
  target?: string;
  item?: string;
  count?: number;
  beats?: Beat[];
  answer?: string; // Verbatim words the player supplied as their answer.
  method?: 'drop' | 'throw' | 'send';
  destination?: string; // 'here', 'unknown' or an object ID
  description?: string; // Unmatched player wording, never a reference.
}

export interface Sequence {
  kind: 'sequence';
  steps: { text: string; action?: Action; choice?: Extract<Proposal, { kind: 'clarify' }> }[];
}

export type Proposal =
  | Sequence
  | Action
  | { kind: 'hint' }
  | { kind: 'quote' }
  | {
      kind: 'question';
      target?: string;
      topic?: 'inspect' | 'possibility' | 'general' | 'visibility' | 'location';
    }
  | { kind: 'clarify'; options: Action[] }
  | { kind: 'unsupported' }
  | { kind: 'cancel' };

export interface Briefing {
  dark?: boolean;
  playerName?: string;
  gameMasterName?: string;
  premise: string;
  voice: string;
  mode: 'Classic';
  scene: Scene;
  posture?: string;
  objects: {
    id: string;
    name: string;
    aliases: string[];
    portable: boolean;
    held?: true;
    seat?: boolean;
    status?: string;
  }[];
  actions: {
    id: string;
    label: string;
    meaning: string;
    aliases: string[];
    target?: string;
    argument?: 'item' | 'count' | 'beats' | 'answer';
    available: boolean;
    source?: 'reachable';
  }[];
  freeRefusals?: Record<string, string>;
  exactAliases?: string[];
  implicitPhrases?: Record<string, string[]>;
  visit: number;
  routes: { id: string; label: string; aliases: string[]; blocked?: string; wayBack?: boolean }[];
  focus: string | null;
  knownClues: string[];
  pending: Action[];
}

export interface InterpretationInput {
  text: string;
  briefing: Briefing;
}

export interface NarrationInput {
  warnings?: string[];
  notices?: string[];
  unattempted?: string[];
  request?: Proposal;
  steps?: {
    action: string;
    outcome: string;
    observations: string[];
    discovery?: Discovery;
    literal?: string;
    notices?: string[];
  }[];
  // Only observable facts. An empty list is meaningful even when a fallback exists.
  observations: string[];
  discovery?: Discovery;
  literal?: string;
  guidance?: string[];
  direct?: boolean;
  banter?: { voice: string; prefix: string };
  conversational?: boolean;
  text: string;
  briefing: Briefing;
  consequence: string;
  action: string;
  outcome: 'succeeded' | 'blocked' | 'observed' | 'clarify' | 'cancelled' | 'no_action';
  facts: { changed: string[]; unchanged: string[] };
}

// The caller sees only public projections. Each operation is checked against
// the draft as it exists now, never against a saved copy of the opening scene.
export type Evidence = {
  briefing: Briefing;
  remaining: { actions: number; reads: number };
  stop?: 'blocked' | 'interrupted' | 'limit' | 'finished' | 'loss' | 'control';
  result?: Pick<
    NarrationInput,
    'outcome' | 'observations' | 'discovery' | 'literal' | 'notices' | 'warnings' | 'facts'
  >;
  read?: { scope: string; complete: boolean; items: Briefing['objects'] };
};

export type Conversation = (
  input: InterpretationInput,
  perform: (operation: unknown) => Evidence,
) => Promise<string>;

export interface GameMaster {
  converse?: Conversation;
  presentation?: 'baseline' | 'world' | 'guided';
  onFallback?(): void;
  interpret?(input: InterpretationInput): Promise<unknown>;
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
        ? a.locations.some((location) => location.routes.some((exit) => exit.id === value.target))
        : value.verb !== 'look' && value.verb !== 'stand' && value.verb !== 'wait' && known(value.target))) &&
    hasKeys(value, ['kind', 'verb', 'target', 'item', 'count', 'beats', 'answer', 'method', 'destination', 'description']) &&
    (value.method === undefined ||
      (value.verb === 'drop' && ['drop', 'throw', 'send'].some((method) => method === value.method))) &&
    (value.destination === undefined ||
      ((value.verb === 'drop' || custom?.effect.type === 'store') &&
        (value.destination === 'here' || value.destination === 'unknown' || known(value.destination)))) &&
    (value.description === undefined ||
      (typeof value.description === 'string' &&
        value.description.trim().length > 0 &&
        value.description.length <= 80)) &&
    (value.item === undefined || (custom?.effect.type === 'store' && known(value.item))) &&
    (value.answer === undefined ||
      (custom?.effect.type === 'switch' &&
        custom.effect.answer !== undefined &&
        typeof value.answer === 'string' &&
        value.answer.trim() === value.answer &&
        value.answer.length > 0 &&
        value.answer.length <= 80)) &&
    (value.beats === undefined ||
      (custom?.effect.type === 'switch' &&
        custom.effect.sequence !== undefined &&
        Array.isArray(value.beats) &&
        value.beats.length > 0 &&
        value.beats.length <= 32 &&
        value.beats.every((beat) => beat === 'short' || beat === 'long'))) &&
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
      case 'sequence': {
        const steps = value.steps;
        if (
          hasKeys(value, ['kind', 'steps']) &&
          Array.isArray(steps) &&
          steps.length >= 2 &&
          steps.length <= maxActions &&
          Array.from(steps).every(
            (step, i) =>
              record(step) &&
              hasKeys(step, ['text', 'action', 'choice']) &&
              typeof step.text === 'string' &&
              step.text.trim() &&
              step.text.length <= 500 &&
              (step.choice !== undefined
                ? step.action === undefined &&
                  record(step.choice) &&
                  step.choice.kind === 'clarify' &&
                  validateProposal(a, step.choice).kind === 'clarify'
                : isAction(a, step.action) ||
                  (step.action === undefined && i === steps.length - 1 && steps[i - 1]?.action?.verb === 'move')),
          )
        )
          return { kind: 'sequence', steps };
        break;
      }
      case 'question':
        if (
          hasKeys(value, ['kind', 'target', 'topic']) &&
          (value.target === undefined || a.objects.some((object) => object.id === value.target)) &&
          [undefined, 'inspect', 'possibility', 'general', 'visibility', 'location'].includes(
            value.topic as string | undefined,
          )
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
          value.options.every((option): option is Action => isAction(a, option) && option.answer === undefined) &&
          new Set(
            value.options.map((option) =>
              JSON.stringify([
                option.verb,
                option.target,
                option.item,
                option.count,
                option.beats,
                option.method,
                option.destination,
              ]),
            ),
          ).size === value.options.length
        ) {
          return { kind: 'clarify', options: value.options };
        }
        break;
      case 'hint':
      case 'quote':
      case 'unsupported':
      case 'cancel':
        if (hasKeys(value, ['kind'])) return { kind: value.kind };
    }
  }
  throw Object.assign(new Error('The Game Master returned an invalid interpretation.'), {
    name: 'InvalidProposal',
  });
}
