import { playInteractions } from '../format/containers.ts';
import { parametersFor, validInput, type Inputs, type Parameters } from '../format/parameters.ts';
import { standard, type Adventure } from '../format/adventure.ts';

export const maxActions = 5;

export interface Scene {
  canSee: boolean;
  location: string;
  description: string;
  exits: string[];
  locationItems: string[];
  inventory: string[];
  objective: string;
  won: boolean;
  lost?: boolean;
  quit?: boolean;
  canQuit?: boolean;
  inventoryTakesStep?: boolean;
  score?: number;
  maxScore?: number;
  rank?: string;
  optionalObjectives?: { text: string; completed: boolean }[];
}

export interface Action {
  kind: 'action';
  verb: string;
  target?: string;
  parameters?: Inputs;
  method?: 'drop' | 'throw' | 'send';
  destination?: string; // 'here', 'unknown' or an object ID
  description?: string; // Unmatched player wording, never a reference.
}

export type Proposal =
  | Action
  | { kind: 'hint' }
  | { kind: 'score' }
  | { kind: 'quote' }
  | {
      kind: 'question';
      target?: string;
      topic?: 'inspect' | 'general' | 'visibility' | 'location';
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
  objects: {
    id: string;
    name: string;
    aliases: string[];
    portable: boolean;
    outOfReach?: true;
    held?: true;
    inside?: string;
    status?: string;
  }[];
  actions: {
    verb: string;
    meaning: string;
    targetId?: string;
    targetless?: true;
    parameters?: Parameters;
    available: boolean;
    observedCount?: number;
    source?: 'reachable';
  }[];
  freeRefusals?: Record<string, string>;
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

export interface Discovery {
  observation: string;
  guidance?: string;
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
  result?: { performedCount?: number } & Pick<
    NarrationInput,
    'outcome' | 'observations' | 'guidance' | 'discovery' | 'literal' | 'notices' | 'warnings' | 'facts'
  >;
  read?: { scope: string; complete: boolean; items: Briefing['objects'] };
};

export type Conversation = (
  input: InterpretationInput,
  perform: (operation: unknown) => Evidence,
  // An adapter can exhaust its tool budget before the engine reaches maxActions.
  closeOrder?: () => Evidence | undefined,
) => Promise<string>;

export type Advice = { text: string; level: 'nudge' | 'clue' | 'solution' };

// A private, one-shot input. Never add these steps to Briefing or Evidence.
export interface HintInput {
  question: string;
  scene: Scene;
  solutions: { objective: string; steps: string[] }[];
  discoveries: string[];
  previous: Advice[];
  level: Advice['level'];
}

export interface GameMaster {
  writeHint?(input: HintInput): Promise<{ kind: Advice['level'] | 'clarification'; text: string }>;
  converse?: Conversation;
  presentation?: 'baseline' | 'world' | 'guided';
  onFallback?(): void;
  narrate?(input: NarrationInput): Promise<unknown>;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

export function parameterKey(inputs?: Inputs) {
  return JSON.stringify(Object.entries(inputs ?? {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

// Resolve only declared object inputs. An ordinary string can resemble an ID.
export function objectArguments(definitions: Parameters | undefined, values: Inputs | undefined): string[] {
  return Object.entries(values ?? {}).flatMap(([key, value]) =>
    definitions?.[key]?.type === 'object' && typeof value === 'string' ? [value] : []);
}

function validParameters(definitions: Parameters | undefined, values: unknown, choice: boolean) {
  if (values === undefined) return true;
  if (!definitions || !record(values)) return false;
  return Object.entries(values).every(([name, value]) =>
    Object.hasOwn(definitions, name) && (!choice || definitions[name].source !== 'player') &&
    validInput(definitions[name], value));
}

// The provider can list a verb once even when its targets accept different inputs.
export function offeredInteraction(scene: Briefing, verb: unknown, targetId: unknown) {
  const rows = scene.actions.filter(row => row.verb === verb);
  return targetId === undefined
    ? (rows.length === 1 ? rows[0] : undefined)
    : rows.find(row => row.targetId === targetId);
}

function isAction(a: Adventure, value: unknown, choice = false, rules = playInteractions(a)): value is Action {
  if (!record(value) || value.kind !== 'action') return false;
  if (a.inventoryTakesStep && value.verb === 'inventory')
    return !choice && hasKeys(value, ['kind', 'verb']);
  const matches = rules.filter(action => action.verb === value.verb);
  if (value.target !== undefined && matches.some(action => action.targetId === undefined)) return false;
  const exact = matches.find(action => action.targetId === value.target);
  const candidates = exact ? [exact] : matches;
  if (choice && matches.length > 1 && !exact) return false;
  const known = (id: unknown) => a.objects.some((object) => object.id === id);
  return (
    (matches.length > 0 || standard.some((verb) => verb === value.verb)) &&
    (value.target === undefined ||
      (value.verb === 'move'
        ? a.locations.some((location) => location.routes.some((exit) => exit.id === value.target))
        : value.verb !== 'look' && value.verb !== 'wait' && known(value.target))) &&
    hasKeys(value, ['kind', 'verb', 'target', 'parameters', 'method', 'destination', 'description']) &&
    (value.method === undefined ||
      (value.verb === 'drop' && ['drop', 'throw', 'send'].some((method) => method === value.method))) &&
    (value.destination === undefined ||
      (value.verb === 'drop' &&
        (value.destination === 'here' || value.destination === 'unknown' || known(value.destination)))) &&
    (value.description === undefined ||
      (typeof value.description === 'string' &&
        value.description.trim().length > 0 &&
        value.description.length <= 80)) &&
    (value.parameters === undefined || candidates.some(rule => {
      const fields = parametersFor(rule);
      return validParameters(fields, value.parameters, choice) &&
        objectArguments(fields, value.parameters as Inputs).every(known);
    }))
  );
}

export function validateProposal(a: Adventure, value: unknown, rules = playInteractions(a)): Proposal {
  if (isAction(a, value, false, rules)) return value;
  if (record(value)) {
    switch (value.kind) {
      case 'question':
        if (
          hasKeys(value, ['kind', 'target', 'topic']) &&
          (value.target === undefined || a.objects.some((object) => object.id === value.target)) &&
          [undefined, 'inspect', 'general', 'visibility', 'location'].includes(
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
          value.options.every((option): option is Action => isAction(a, option, true)) &&
          new Set(
            value.options.map((option) =>
              JSON.stringify([
                option.verb,
                option.target,
                parameterKey(option.parameters),
                option.method,
                option.destination,
              ]),
            ),
          ).size === value.options.length
        ) {
          return { kind: 'clarify', options: value.options };
        }
        break;
      case 'score':
        if (a.scoring && hasKeys(value, ['kind'])) return { kind: 'score' };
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
