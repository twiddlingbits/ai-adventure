import { engineId as id, needs as requires } from "../adventure/listing.ts";
import { readIllustrations, pictureExitMarkers, pictureObjectTargets, reverseView } from "../adventure/illustrations.mjs";
import { illustrationAccess, illustrationKey } from "./illustration-access.ts";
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
  handouts?:string[];
};
type Save = {gameId:string, hash:string, edition:string|null, position:Position};

const formatVersion = 1;

// Only an explicit version or identity mismatch permits a host to offer a restart.
// Keep missing or malformed metadata and damaged positions on the ordinary error path.
export function checkIdentity(version:number, saved:Pick<Save,"gameId"|"hash"|"edition">,
  story:{id:string; hash:string}, edition:string|null) {
  if (!Number.isSafeInteger(version) || version < 1 ||
      typeof saved?.gameId !== "string" || !saved.gameId.trim() ||
      typeof saved.hash !== "string" || !/^[a-f0-9]{64}$/.test(saved.hash) ||
      !(saved.edition === null || (typeof saved.edition === "string" && saved.edition.trim())))
    throw Error("Incompatible Thinking checkpoint.");
  if (version !== formatVersion || saved.gameId !== story.id || saved.hash !== story.hash || saved.edition !== edition)
    throw Object.assign(Error("Incompatible Thinking checkpoint."),{code:"UAI_INCOMPATIBLE_SAVE"});
}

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
  let media = illustrationAccess(story.hash,story.art?.assets);
  let current:Position | undefined;
  let pending = false;
  const lifetime = new AbortController();

  function available() {
    lifetime.signal.throwIfAborted();
    if (pending) throw Error("A session operation is already in progress.");
  }
  function accept(next:Position) {
    const fresh = illustrationAccess(story.hash,story.art?.assets);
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
    getPlayerView:() => view(story.title, media.picture, current, story),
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
      checkIdentity(save?.formatVersion,state,story,edition);
      if (!validPosition(position, images)) throw Error("Incompatible Thinking checkpoint.");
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
  const handouts = turn.handout ? [...new Set([...(before.handouts ?? []),turn.handout])] : before.handouts;
  // Host history, transcripts and receipts do not belong in the checkpoint.
  const next = {...position, turn:before.turn+1, history:[...before.history, turn].slice(-2),
    ...(images && {solved:[...before.solved!, ...(turn.newlySolved ?? [])]}),
    ...(before.turn === 0 && {opening:before.opening}),
    ...(handouts && {handouts})};
  return {next, extra:{createsUndoPoint}};
}

export function validPosition(position:Position, images?:SceneImage[]) {
  const {turn, history, scene, outcome, memory, opening} = position ?? {};
  const text = (s:unknown, max:number) => typeof s === "string" && !!s.trim() && s.length <= max;
  const known = (file:string, kind:string) => images?.some(item => item.kind === kind && item.file === file);
  if (position?.handouts !== undefined && (!images || !Array.isArray(position.handouts) ||
      position.handouts.length > turn || new Set(position.handouts).size !== position.handouts.length ||
      !Array.from(position.handouts).every(file=>known(file,"handout")))) return false;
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

type Section = "visibleObjects"|"inventory";
function interactions(scene:Scene,playing:boolean,picture:Picture) {
  const sections = {visibleObjects:"visibleObjects" in scene ? scene.visibleObjects : [], inventory:scene.inventory};
  const named = (item:string|{name:string}) => typeof item === "string" ? item : item.name;
  return (section:Section) => sections[section].map((value,index) => {
    const name = named(value);
    const illustration = typeof value === "object" && value.image ? picture(value.image) : undefined;
    const item = {name,...(illustration && {illustration})};
    if (!playing) return item;
    const transfer = section === "visibleObjects"
      ? {label:"Take",command:"Pick up "+JSON.stringify(name)}
      : {label:"Drop",command:"Drop "+name};
    const useOn = (["visibleObjects","inventory"] as const).flatMap(dest=>
      sections[dest].flatMap((target,i)=>dest===section && index===i ? [] :
        [{section:dest,index:i,command:"Use "+name+" on "+named(target)}]));
    return {...item, command:"Examine "+name, transfer, ...(useOn.length && {useOn})};
  });
}

// Only the active scene defines clickable regions. A handout may still be in
// the host transcript long after it leaves the Game Master's two-turn window.
export function markers(story:{hash:string}|undefined,current:Position) {
  const {scene,handouts=[]} = current;
  if (!story || !("image" in scene)) return {reverse:undefined};
  const placements = (entries:{exit:string,x:number,y:number,handout?:string}[]) =>
    entries.map(({exit,x,y,handout})=>({exitIndex:scene.exits.findIndex(e=>e.label===exit),x,y,
      ...(handout && {handoutKey:illustrationKey(story.hash,handout)})}));
  const targets = (items:{index:number,x:number,y:number,width:number,height:number}[]) =>
    items.map(({index,...area})=>({visibleIndex:index,...area}));
  const reverse = reverseView(story,scene);
  return {
    exitMarkers:placements(pictureExitMarkers(story,scene,handouts.map(handout=>({handout})))),
    objectTargets:targets(pictureObjectTargets(story,scene)),
    ...(reverse && {reverse:{file:reverse.image,exitMarkers:placements(reverse.exitMarkers),objectTargets:targets(reverse.objectTargets)}}),
  };
}

export function view(title:string, picture:Picture, current?:Position, story?:{hash:string}) {
  if (!current) return {title, screen:"ready" as const, input:{kind:"none" as const}};
  const {scene, turn, outcome} = current;
  const playing = outcome === "playing";
  const items = interactions(scene,playing,picture);
  const {reverse,...regions} = markers(story,current);
  const back = reverse && picture(reverse.file);
  return {title, turn, screen:playing ? "play" as const : "end" as const, ...ending(outcome),
    input:{kind:playing ? "line" as const : "none" as const},
    location:{name:scene.location, description:scene.description},
    ...("image" in scene && {illustration:picture(scene.image), visibleObjects:items("visibleObjects"),
      ...regions, ...(back && {reverseView:{...back,exitMarkers:reverse.exitMarkers,objectTargets:reverse.objectTargets}}),
      solvedPuzzles:[...(current.solved ?? [])]}),
    inventory:items("inventory"),
    exits:scene.exits.map(exit => {
      const label = typeof exit === "string" ? exit : exit.label;
      return {label, ...(playing && {command:"Go via " + JSON.stringify(label)})};
    }),
    objective:scene.objective, optionalObjectives:[...scene.optionalObjectives]};
}
