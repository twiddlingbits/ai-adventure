import { initialState, scene, type Adventure, type GameState, type play } from "../engine/index.ts";
import type { GameRequest, GameView } from "../contracts/game.ts";

type Move = Extract<GameRequest, { runId: string }>;
export type Command = Move & { text: string };
export type Turn = { input: string; reply: string };
type Result = Awaited<ReturnType<typeof play>>;
type Event = Result["event"];
type Entry = Turn & {
  revision: number;
  location: string;
  event?: Event;
};

// Each bookmark owns its bounded slice of history. Long stretches of questions
// can age out of the current window without corrupting the previous undo point.
type Frame = { state: GameState; history: Entry[]; offset: number };
type Receipt = {
  command: Command;
  scene: GameView["scene"];
  revision: number;
  canUndo: boolean;
  canRestore: boolean;
};

export interface Run extends Frame {
  storyId: string;
  definition: string;
  runId: string;
  playerName: string;
  revision: number;
  undo?: Frame;
  checkpoint?: Frame;
  clarification?: Frame;
  awaiting?: string;
  receipts: Receipt[];
  pending?: { lease: string; expires: number };
}

export interface Session {
  runs: Run[];
  calls: number;
  touched: number;
}

export function definition(adventure: Adventure) {
  return JSON.stringify([adventure.id, adventure.formatVersion, adventure.contentVersion]);
}

export function fresh(adventure: Adventure, playerName: string): Run {
  return {
    storyId: adventure.id,
    definition: definition(adventure),
    runId: crypto.randomUUID(),
    playerName,
    state: initialState(adventure),
    history: [],
    offset: 0,
    revision: 0,
    receipts: [],
  };
}

function status(adventure: Adventure, run: Run) {
  return {
    revision: run.revision,
    scene: scene(adventure, run.state),
    canUndo: !!run.undo,
    canRestore: !!run.history.length,
  };
}

export function view(adventure: Adventure, run: Run, receipt?: Receipt): Omit<GameView, "mode"> {
  const { revision, scene: current, canUndo, canRestore } = receipt ?? status(adventure, run);
  const active = run.history.filter((t) => t.revision <= revision);
  return {
    title: adventure.title,
    theme: adventure.theme,
    storyId: adventure.id,
    runId: run.runId,
    playerName: run.playerName,
    revision,
    canUndo,
    canRestore,
    opening: scene(adventure, initialState(adventure)).description,
    scene: current,
    offset: run.offset + Math.max(0, active.length - windowSize),
    transcript: active.slice(-windowSize).map(({ input, reply }) => ({ input, reply })),
  };
}

export function same(a: Command, b: Command) {
  return (
    a.runId === b.runId &&
    a.revision === b.revision &&
    a.requestId === b.requestId &&
    a.text === b.text &&
    a.action === b.action &&
    a.playerName === b.playerName
  );
}

const windowSize = 80;
// The oldest retryable response may still need the preceding window.
const retained = 2 * windowSize - 1;
function record(adventure: Adventure, next: Run, command: Command): Run {
  const receipt = { command, ...status(adventure, next) };
  return { ...next, pending: undefined, receipts: [...next.receipts, receipt].slice(-windowSize) };
}

export function restart(adventure: Adventure, run: Run, command: Command) {
  return record(adventure, fresh(adventure, command.playerName ?? run.playerName), command);
}

export function rewind(adventure: Adventure, run: Run, command: Command) {
  const point =
    command.action === "undo"
      ? run.undo
      : (run.checkpoint ?? { state: initialState(adventure), history: [], offset: 0 });
  if (!point || !run.history.length) return;
  // A rewind cuts a branch. No receipt or worker from that branch can replay it.
  return record(
    adventure,
    {
      ...run,
      ...point,
      revision: run.revision + 1,
      undo: undefined,
      clarification: undefined,
      awaiting: undefined,
      receipts: [],
    },
    command,
  );
}

export function advance(adventure: Adventure, run: Run, command: Command, result: Result) {
  const { state, history, offset } = run;
  // "Pull the lever and tap" may ask for the rhythm, without numbered
  // choices. Only an answer to that action belongs to the original undo.
  const answering =
    !result.event ||
    (state.pending.length ? result.event.answeredChoice === true : result.event.action === run.awaiting);
  const before = (answering && run.clarification) || { state, history, offset };
  const revision = run.revision + 1;
  const entry: Entry = {
    revision,
    input: command.text,
    reply: result.reply,
    location: state.room,
    event: result.event,
  };
  const pending = result.state.pending.length > 0;
  const awaiting =
    !result.event || (answering && result.event.outcome === "clarify" && run.awaiting)
      ? run.awaiting
      : result.event.awaiting;
  return record(
    adventure,
    {
      ...run,
      revision,
      state: result.state,
      history: [...history, entry].slice(-retained),
      offset: offset + (history.length >= retained ? 1 : 0),
      undo: result.event?.meaningful ? before : run.undo,
      checkpoint:
        (result.state.won || result.event?.enteredDanger) &&
        (!before.state.encounter || before.state.encounter.stage === "quiet")
          ? before
          : run.checkpoint,
      clarification: pending || awaiting ? before : undefined,
      awaiting,
    },
    command,
  );
}
