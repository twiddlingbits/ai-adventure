import { moduleStory } from "../adventure/read-folder.mjs";
import { advance, start, validMoveText, validScene } from "../engine/turns.mjs";
import { notebookLimit } from "../engine/notebook-edits.mjs";
import { languageGameMaster } from "../game-master/language-service.mjs";
import { aboutEngine } from "./create-session.mjs";

import type { Outcome, SceneText, Turn } from "../engine/turns.mjs";

// This independent implementation accepts only the source and service it uses.
// The integration test checks the export against UAI's public GameEngine type.
type Source = {
  entry:string;
  listing?:{id:string, edition:string, entry:string, engine:string, requires?:string[]};
  read(path:string):Promise<Uint8Array>;
};
type Services = {
  callLanguageModel?:(request:{instructions:string, input:string, signal?:AbortSignal})=>Promise<string>;
};
type Options = {signal?:AbortSignal};
type Position = {
  scene:SceneText & {inventory:string[], exits:string[]};
  opening?:string;
  memory:string;
  turn:number;
  outcome:Outcome;
  history:Pick<Turn,"text"|"reply">[];
};
type Save = {gameId:string, hash:string, edition:string|null, position:Position};

const id = "ai-adventure-kit/engine";
const formatVersion = 1;
const requires = Object.freeze(["ai"]);

export const engine = Object.freeze({id, version:aboutEngine().version, apiVersion:1, createSession});

// Phase 1 reads one text adventure. Only the host knows where its bytes live.
async function createSession(source:Source, {callLanguageModel}:Services = {}) {
  const {entry, listing} = source;
  if (typeof callLanguageModel !== "function") throw Error("Thinking requires a language model service.");
  const bytes = await source.read(entry);
  const story = moduleStory(new TextDecoder("utf-8", {fatal:true}).decode(bytes));
  if (listing && (listing.id !== story.id || listing.entry !== entry || listing.engine !== id ||
      !listing.edition?.trim() || (listing.requires && (listing.requires.length !== 1 || listing.requires[0] !== "ai"))))
    throw Error("Listing does not match this Thinking adventure.");
  const edition = listing?.edition ?? null;
  let current:Position | undefined;
  let pending = false;
  const lifetime = new AbortController();

  function available() {
    lifetime.signal.throwIfAborted();
    if (pending) throw Error("A session operation is already in progress.");
  }
  async function perform<T>(signal:AbortSignal | undefined,
      transition:(gm:ReturnType<typeof languageGameMaster>)=>Promise<{next:Position, result:T}>) {
    available();
    const cancel = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
    cancel.throwIfAborted();
    pending = true;
    try {
      const {next,result} = await transition(languageGameMaster(story.module, callLanguageModel, cancel));
      cancel.throwIfAborted();
      current = next;
      return result;
    } finally { pending = false; }
  }

  return {
    gameId:String(story.id), requires,
    getPlayerView:() => view(story.title, current),
    async start({signal}:Options = {}) {
      if (current) throw Error("This adventure has already started.");
      return perform(signal, async gm => {
        const {scene, opening, memory, outcome} = await start(gm);
        const next = {scene:scene as Position["scene"], opening, memory, outcome, turn:0, history:[]};
        return {next, result:reply(next)};
      });
    },
    async submit(input:{kind:string, text?:string}, {signal}:Options = {}) {
      const before = current;
      if (before?.outcome !== "playing" || input?.kind !== "line") throw Error("Expected a line during play.");
      const text = input.text;
      if (!validMoveText(text)) throw Error("Invalid Thinking command.");
      return perform(signal, async gm => {
        const {position, turn, createsUndoPoint} = await advance(before, text, gm);
        // Host history, transcripts and receipts do not belong in the checkpoint.
        const next = {...position, turn:before.turn+1, history:[...before.history, turn].slice(-2),
          ...(before.turn === 0 && {opening:before.opening})};
        return {next, result:{...reply(next), createsUndoPoint}};
      });
    },
    snapshot() {
      available();
      if (!current) throw Error("Start the adventure before saving.");
      return {formatVersion, state:{gameId:story.id, hash:story.hash, edition, position:structuredClone(current)}};
    },
    restore(save:{formatVersion:number, state:unknown}) {
      available();
      const state = save?.state as Save;
      const position = structuredClone(state?.position);
      if (save?.formatVersion !== formatVersion || state?.gameId !== story.id || state.hash !== story.hash ||
          state.edition !== edition || !validPosition(position)) throw Error("Incompatible Thinking checkpoint.");
      current = position;
      return reply(current);
    },
    close() { lifetime.abort(); },
  };
}

function validPosition(position:Position) {
  const {turn, history, scene, outcome, memory, opening} = position ?? {};
  const text = (s:unknown, max:number) => typeof s === "string" && !!s.trim() && s.length <= max;
  return Number.isSafeInteger(turn) && turn >= 0 && validScene(scene) &&
    (outcome === "playing" || (turn > 0 && ["won","lost"].includes(outcome))) &&
    typeof memory === "string" && memory.length <= notebookLimit &&
    (turn < 2 ? text(opening,4000) : opening === undefined) &&
    Array.isArray(history) && history.length === Math.min(turn,2) &&
    history.every(row => text(row?.text,1000) && text(row.reply,4000));
}

function ending(outcome:Outcome) {
  return outcome === "won" ? {outcome:"victory" as const} : outcome === "lost" ? {outcome:"defeat" as const} : {};
}

function reply({outcome, history, opening}:Position) {
  return {status:outcome === "playing" ? "ok" as const : "ended" as const, ...ending(outcome),
    parts:[{type:"text" as const, text:history.at(-1)?.reply ?? opening!}]};
}

function view(title:string, current?:Position) {
  if (!current) return {title, screen:"ready" as const, input:{kind:"none" as const}};
  const {scene, turn, outcome} = current;
  const playing = outcome === "playing";
  return {title, turn, screen:playing ? "play" as const : "end" as const, ...ending(outcome),
    input:{kind:playing ? "line" as const : "none" as const},
    location:{name:scene.location, description:scene.description},
    inventory:scene.inventory.map(name => ({name, ...(playing && {command:"Examine " + name})})),
    exits:scene.exits.map(label => ({label, ...(playing && {command:"Go via " + JSON.stringify(label)})})),
    objective:scene.objective, optionalObjectives:[...scene.optionalObjectives]};
}
