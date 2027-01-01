import { engineId as id, needs as requires } from "../adventure/listing.ts";
import { readIllustrations } from "../adventure/illustrations.mjs";
import { illustrationAccess } from "./illustration-access.ts";
import { moduleStory } from "../adventure/read-folder.mjs";
import { advance, start, validMoveText, validScene } from "../engine/turns.mjs";
import { notebookLimit } from "../engine/notebook-edits.mjs";
import { languageGameMaster } from "../game-master/language-service.mjs";
import { aboutEngine } from "./create-session.mjs";

import type { Outcome, Scene, SceneImage, Turn } from "../engine/turns.mjs";

// This independent implementation accepts only the source and service it uses.
// The integration test checks the export against UAI's public GameEngine type.
type Source = {
  entry:string;
  listing?:{id:string, title?:string, edition:string, entry:string, engine:string, requires?:string[]};
  read(path:string):Promise<Uint8Array>;
};
type Services = {
  callLanguageModel?:(request:{instructions:string, input:string, signal?:AbortSignal})=>Promise<string>;
};
type Options = {signal?:AbortSignal};
type Position = {
  scene:Scene;
  opening?:string;
  memory:string;
  turn:number;
  outcome:Outcome;
  history:Turn[];
  solved?:string[];
};
type Save = {gameId:string, hash:string, edition:string|null, position:Position};

const formatVersion = 1;

export const engine = Object.freeze({id, version:aboutEngine().version, apiVersion:1, createSession});

// The host owns resource access. The engine decodes the adventure and checks its build.
async function createSession(source:Source, {callLanguageModel}:Services = {}) {
  const {entry, listing} = source;
  if (!entry.endsWith(".aak.md")) throw Error("Expected a .aak.md entry. Rename module.md to module.aak.md.");
  if (typeof callLanguageModel !== "function") throw Error("Thinking requires a language model service.");
  const bytes = await source.read(entry);
  const base = moduleStory(new TextDecoder("utf-8", {fatal:true}).decode(bytes));
  if (listing && (listing.id !== base.id || (listing.title !== undefined && listing.title !== base.title) ||
      listing.entry !== entry || listing.engine !== id ||
      !listing.edition?.trim() || (listing.requires && (listing.requires.length !== 1 || listing.requires[0] !== requires[0]))))
    throw Error("Listing does not match this Thinking adventure.");
  const edition = listing?.edition ?? null;
  const story = await readIllustrations(base,source);
  const images:SceneImage[] | undefined = story.art?.images;
  let media = illustrationAccess(story.art?.assets);
  let current:Position | undefined;
  let pending = false;
  const lifetime = new AbortController();

  function available() {
    lifetime.signal.throwIfAborted();
    if (pending) throw Error("A session operation is already in progress.");
  }
  function accept(next:Position) {
    const fresh = illustrationAccess(story.art?.assets);
    const result = reply(next,fresh.picture);
    media.close();
    media = fresh;
    current = next;
    return result;
  }
  async function perform<T>(signal:AbortSignal | undefined,
      transition:(gm:ReturnType<typeof languageGameMaster>)=>Promise<{next:Position, extra:T}>) {
    available();
    const cancel = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
    cancel.throwIfAborted();
    pending = true;
    try {
      const {next,extra} = await transition(languageGameMaster(story.module, callLanguageModel, cancel, images));
      cancel.throwIfAborted();
      return {...accept(next), ...extra};
    } finally { pending = false; }
  }

  return {
    gameId:String(story.id), requires,
    getPlayerView:() => view(story.title, media.picture, current),
    ...(images && {openMedia:(ref:string, signal:AbortSignal) => media.openMedia(ref,signal)}),
    async start({signal}:Options = {}) {
      if (current) throw Error("This adventure has already started.");
      return perform(signal, gm => playPosition(undefined, undefined, gm, images));
    },
    async submit(input:{kind:string, text?:string}, {signal}:Options = {}) {
      const before = current;
      if (before?.outcome !== "playing" || input?.kind !== "line") throw Error("Expected a line during play.");
      const text = input.text;
      if (typeof text !== "string" || !validMoveText(text)) throw Error("Invalid Thinking command.");
      return perform(signal, gm => playPosition(before, text, gm, images));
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
          state.edition !== edition || !validPosition(position, images)) throw Error("Incompatible Thinking checkpoint.");
      return accept(position);
    },
    close() { lifetime.abort(); media.close(); },
  };
}

// The portable service and the configured author preview share one position model.
// Undo history, command receipts and rendering belong to their host.
type Responder = Parameters<typeof advance>[2];
export function playPosition(before:undefined, text:undefined, gm:Responder, images?:SceneImage[]):
  Promise<{next:Position, extra:{}}>;
export function playPosition(before:Position, text:string, gm:Responder, images?:SceneImage[]):
  Promise<{next:Position, extra:{createsUndoPoint:boolean}}>;
export async function playPosition(before:Position|undefined, text:string|undefined,
    gm:Responder, images?:SceneImage[]) {
  if (!before) {
    const {scene, opening, memory, outcome} = await start(gm,images);
    const next = {scene, opening, memory, outcome, turn:0, history:[], ...(images && {solved:[]})};
    return {next, extra:{}};
  }
  const {position, turn, createsUndoPoint} = await advance(before, text!, gm, images, before.solved);
  // Host history, transcripts and receipts do not belong in the checkpoint.
  const next = {...position, turn:before.turn+1, history:[...before.history, turn].slice(-2),
    ...(images && {solved:[...before.solved!, ...(turn.newlySolved ?? [])]}),
    ...(before.turn === 0 && {opening:before.opening})};
  return {next, extra:{createsUndoPoint}};
}

export function validPosition(position:Position, images?:SceneImage[]) {
  const {turn, history, scene, outcome, memory, opening} = position ?? {};
  const text = (s:unknown, max:number) => typeof s === "string" && !!s.trim() && s.length <= max;
  const known = (file:string, kind:string) => images?.some(item => item.kind === kind && item.file === file);
  if (!images && position?.solved !== undefined) return false;
  if (images && (!Array.isArray(position?.solved) || position.solved.length > 4*turn ||
      !Array.from(position.solved).every(name => text(name,80)))) return false;
  return Number.isSafeInteger(turn) && turn >= 0 && validScene(scene,images) &&
    (outcome === "playing" || (turn > 0 && ["won","lost"].includes(outcome))) &&
    typeof memory === "string" && memory.length <= notebookLimit &&
    (turn < 2 ? text(opening,4000) : opening === undefined) &&
    Array.isArray(history) && history.length === Math.min(turn,2) &&
    Array.from(history).every(row => validMoveText(row?.text) && text(row.reply,4000) &&
      (row.handout == null || known(row.handout,"handout")) &&
      (row.examined === undefined || (text(row.examined?.name,160) && known(row.examined.image!,"object"))));
}

function ending(outcome:Outcome) {
  return outcome === "won" ? {outcome:"victory" as const} : outcome === "lost" ? {outcome:"defeat" as const} : {};
}

type Picture = ReturnType<typeof illustrationAccess>["picture"];
function reply({outcome, history, opening}:Position, picture:Picture) {
  const turn = history.at(-1);
  const illustration = picture(turn?.handout ?? turn?.examined?.image);
  const prose = {type:"text" as const, text:turn?.reply ?? opening!};
  const parts = illustration ? [prose,{type:"illustration" as const, illustration,
    ...(turn?.handout && {role:"handout" as const}), text:illustration.caption ?? turn?.examined?.name ?? ""}] : [prose];
  return {status:outcome === "playing" ? "ok" as const : "ended" as const, ...ending(outcome), parts};
}

export function view(title:string, picture:Picture, current?:Position) {
  if (!current) return {title, screen:"ready" as const, input:{kind:"none" as const}};
  const {scene, turn, outcome} = current;
  const playing = outcome === "playing";
  const item = (value:string | {name:string}) => {
    const name = typeof value === "string" ? value : value.name;
    return {name, ...(playing && {command:"Examine " + name})};
  };
  return {title, turn, screen:playing ? "play" as const : "end" as const, ...ending(outcome),
    input:{kind:playing ? "line" as const : "none" as const},
    location:{name:scene.location, description:scene.description},
    ...("image" in scene && {illustration:picture(scene.image), visibleObjects:scene.visibleObjects.map(item)}),
    inventory:scene.inventory.map(item),
    exits:scene.exits.map(exit => {
      const label = typeof exit === "string" ? exit : exit.label;
      return {label, ...(playing && {command:"Go via " + JSON.stringify(label)})};
    }),
    objective:scene.objective, optionalObjectives:[...scene.optionalObjectives]};
}
