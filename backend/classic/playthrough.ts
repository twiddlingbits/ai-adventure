import { initialState, scene, type Adventure, type GameState, type play } from "../../engine/classic/index.ts";
import type { GameRequest, GameView } from "../../contracts/classic/game.ts";

type Move = Extract<GameRequest, { runId: string }>;
export type Command = Move & { text: string };
export type Turn = { input: string; reply: string; drops?: NonNullable<Event>["drops"] };
type Result = Awaited<ReturnType<typeof play>>;
type Event = Result["event"];
type Entry = Turn & {
  revision: number;
  location: string;
  event?: Event;
  pause?: string;
};

// Each bookmark owns its bounded slice of history. Long stretches of questions
// can age out of the current window without corrupting the previous undo point.
type Frame = { state: GameState; history: Entry[]; offset: number };
type Recovery = Frame & { checkpoint?: Frame; clarification?: Frame; awaiting?: string };
// A random opening belongs to its original playthrough, even if a named
// bookmark is loaded after a restart with a different sequence.
type Origin = { state: GameState; opening: string };
type Bookmark = { name: string; player: string; point: Recovery; partial?: Recovery; origin?: Origin };
type Receipt = {
  command: Command;
  scene: GameView["scene"];
  revision: number;
  canUndo: boolean;
  canRestore: boolean;
  undoCount: number;
  saves: GameView["saves"];
  safePoint: GameView["safePoint"];
};

export interface Run extends Frame {
  storyId: string;
  definition: string;
  runId: string;
  playerName: string;
  revision: number;
  undo?: Recovery;
  origin?: Origin;
  earlier?: Recovery[];
  bookmarks?: Bookmark[];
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

function openingText(adventure: Adventure, events: string[] = [], state = initialState(adventure, events)) {
  const description = scene(adventure, state).description;
  return [adventure.premise, ...events, ...(events.includes(description) ? [] : [description])].join("\n\n");
}

export function fresh(adventure: Adventure, playerName: string, seed = crypto.getRandomValues(new Uint32Array(1))[0]): Run {
  const events: string[] = [];
  const state = initialState(adventure, events, seed);
  return {
    storyId: adventure.id,
    definition: definition(adventure),
    runId: crypto.randomUUID(),
    playerName,
    state,
    ...(state.random !== undefined && { origin: { state, opening: openingText(adventure, events, state) } }),
    history: [],
    offset: 0,
    revision: 0,
    receipts: [],
  };
}

const numberOfTurns = (point: Frame) => point.offset + point.history.length;

function capture(run: Run): Recovery {
  const history = run.history.slice(-windowSize);
  return {
    state: run.state,
    history,
    offset: numberOfTurns(run) - history.length,
    checkpoint: run.checkpoint,
    clarification: run.clarification,
    awaiting: run.awaiting,
  };
}

function status(adventure: Adventure, run: Run) {
  const label = (point: Frame) => ({
    location: scene(adventure, point.state).location,
    turn: numberOfTurns(point),
  });

  return {
    revision: run.revision,
    scene: scene(adventure, run.state),
    canUndo: !!run.undo,
    undoCount: run.undo ? 1 + (run.earlier?.length ?? 0) : 0,
    saves: (run.bookmarks ?? []).map(({ name, point }) => ({ name, ...label(point) })),
    safePoint: run.checkpoint ? label(run.checkpoint) : {
      location: scene(adventure, run.origin?.state ?? initialState(adventure)).location, turn: 0,
    },
    canRestore: !!run.history.length,
  };
}

export function view(adventure: Adventure, run: Run, receipt?: Receipt): Omit<GameView, "mode"> {
  const { revision, scene: current, canUndo, canRestore, undoCount, saves, safePoint } =
    receipt?.saves ? receipt : { ...status(adventure, run), ...receipt };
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
    undoCount,
    saves,
    safePoint,
    // Players can enter without reading the catalog. Keep the premise in
    // the opening transcript, outside the repeatable location description.
    opening: run.origin?.opening ?? openingText(adventure),
    scene: current,
    offset: run.offset + Math.max(0, active.length - windowSize),
    transcript: active.slice(-windowSize).map(({ input, reply, pause }) => ({
      input, reply: pause ? reply + " " + pause + " Only the actions described above were saved." : reply,
    })),
  };
}

export function same(a: Command, b: Command) {
  return (
    a.runId === b.runId &&
    a.revision === b.revision &&
    a.requestId === b.requestId &&
    a.text === b.text &&
    a.action === b.action &&
    a.playerName === b.playerName &&
    a.saveName === b.saveName &&
    a.overwrite === b.overwrite
  );
}

const windowSize = 80;
// The oldest retryable response may still need the preceding window.
const retained = 2 * windowSize - 1;
function record(adventure: Adventure, next: Run, command: Command): Run {
  const receipt = { command, ...status(adventure, next) };
  return { ...next, pending: undefined, receipts: [...next.receipts, receipt].slice(-windowSize) };
}

export function restart(adventure: Adventure, run: Run, command: Command, seed?: number) {
  return record(adventure, { ...fresh(adventure, command.playerName ?? run.playerName, seed), bookmarks: run.bookmarks }, command);
}

export function save(adventure: Adventure, run: Run, command: Command) {
  const bookmarks = [...(run.bookmarks ?? [])];
  const name = command.saveName!;
  const slot = bookmarks.findIndex((b) => b.name.toLowerCase() === name.toLowerCase());
  if (slot < 0 ? command.overwrite || bookmarks.length >= 5 : !command.overwrite) return;
  // A partial order can already have changed the world before asking a question.
  // Keep only its own undo point, never the unrelated history of the old branch.
  const partial = run.clarification && run.undo && numberOfTurns(run.clarification) === numberOfTurns(run.undo)
    ? run.undo : undefined;
  bookmarks[slot < 0 ? bookmarks.length : slot] = { name, player: run.playerName, point: capture(run), partial,
    ...(run.origin && { origin: run.origin }) };
  return record(adventure, { ...run, revision: run.revision + 1, bookmarks }, command);
}

export function rewind(adventure: Adventure, run: Run, command: Command) {
  const undo = command.action === "undo";
  const saved = run.bookmarks?.find((b) => b.name.toLowerCase() === command.saveName?.toLowerCase());
  const start = { state: run.origin?.state ?? initialState(adventure), history: [], offset: 0 };
  const point: Recovery | undefined = undo ? run.undo
    : command.saveName ? saved?.point
    : command.action === "restoreStart" ? start : run.checkpoint ?? start;
  if (!point || (!saved && !run.history.length)) return;
  // An old bookmark can have a higher revision than a fresh run. Ensure all
  // restored entries precede the next receipt and none of the discarded ones survive.
  const earlier = undo ? [...(run.earlier ?? [])] : [];
  return record(adventure, {
    ...run,
    state: point.state,
    ...(saved?.origin && { origin: saved.origin }),
    history: point.history,
    offset: point.offset,
    playerName: saved?.player ?? run.playerName,
    revision: Math.max(run.revision, point.history.at(-1)?.revision ?? 0) + 1,
    undo: saved?.partial ?? earlier.pop(),
    earlier,
    checkpoint: command.action === "restore" && !saved ? run.checkpoint : point.checkpoint,
    clarification: point.clarification,
    awaiting: point.awaiting,
    receipts: [],
  }, command);
}

export function advance(adventure: Adventure, run: Run, command: Command, result: Result, pause?: string) {
  const { state, history, offset } = run;
  // "Pull the lever and tap" may ask for the rhythm, without numbered
  // choices. Only an answer to that action belongs to the original undo.
  const answering =
    !result.event ||
    (state.pending.length ? result.event.answeredChoice === true : (result.event.interaction ?? result.event.action) === run.awaiting);
  const current = capture(run);
  const before = (answering && run.clarification) || current;
  const { state: prior, history: entries, offset: priorOffset } = before;
  // A checkpoint never includes other bookmarks, receipts or more checkpoints.
  const frame = { state: prior, history: entries, offset: priorOffset };
  const previous = before === current ? current : { ...frame, checkpoint: run.checkpoint };
  const push = result.event?.meaningful && (!run.undo || numberOfTurns(run.undo) !== numberOfTurns(before));
  const revision = run.revision + 1;
  const lostItem = Object.entries(result.state.positions).some(
    ([id, position]) => position.kind === "lost" && state.positions[id].kind !== "lost",
  );
  const entry: Entry = {
    revision,
    input: command.text,
    reply: result.reply,
    ...(pause && { pause }),
    location: state.location,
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
      undo: push ? previous : run.undo,
      earlier: push && run.undo ? [...(run.earlier ?? []), run.undo].slice(-19) : run.earlier,
      checkpoint:
        (result.state.won || result.state.lost || lostItem || result.event?.enteredDanger) &&
        (!before.state.encounter || before.state.encounter.stage === "quiet")
          ? frame
          : run.checkpoint,
      clarification: pending || awaiting ? frame : undefined,
      awaiting,
    },
    command,
  );
}
