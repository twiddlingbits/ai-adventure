import { randomUUID } from "node:crypto";
import { needs } from "../adventure/listing.ts";
import { validMoveText } from "../engine/turns.mjs";
import { localProvider } from "../game-master/local-provider.mjs";
import { sessionActions, uuid } from "./actions.mjs";
import { speechResponse } from "./performance.mjs";
import { illustrationKey } from "./illustration-access.ts";
import { presentation } from "./player-view.mjs";
import { checkIdentity, markers, playPosition, validPosition, view } from "./uai.ts";

// The GM needs two exchanges. Keep the matching performance frames aligned
// with that window, carrying forward established roles and authorized quotes.
function saveTurn(actions, before, command, next) {
  const shift = before?.state.history.length === 2;
  const state = shift ? {...next,history:[before.state.history[0],...next.history]} : next;
  const saved = actions.save(before,command,state);
  if (shift) {
    saved.state = next;
    if (saved.soundtrack) saved.soundtrack.frames.shift();
    if (saved.performance) {
      const frames = saved.performance.frames;
      const oldest = frames.shift();
      frames[0] = {...frames[0],reply:[],
        roles:[...oldest.roles,...frames[0].roles],images:[...oldest.images,...frames[0].images]};
    }
  }
  return saved;
}

// Only the trusted host stores checkpoints. Reject a damaged track before
// changing a live position, issuing a reference or starting paid work.
function validTracks({state,performance,soundtrack},story) {
  const track = value => uuid(value?.id) && Array.isArray(value.frames) &&
    value.frames.length === state.history.length + 1;
  const effect = (file,kind) => file === null || story.effects?.clips.get(file)?.kind === kind;
  if (soundtrack && (!track(soundtrack) || !story.effects || !soundtrack.frames.every(frame =>
    effect(frame?.ambience,"ambience") && effect(frame?.event,"event")))) return false;
  if (!performance) return true;
  const {slots,narratorId,frames} = performance;
  if (!track(performance) || !Number.isInteger(slots) || slots < 0 || slots > 2 ||
      (narratorId !== undefined && typeof narratorId !== "string")) return false;
  return frames.every(frame => Array.isArray(frame?.reply) && frame.reply.length <= 8 &&
    frame.reply.every(p => Number.isSafeInteger(p?.offset) && p.offset >= 0 &&
      (p.file === undefined || story.narration?.clips.has(p.file))) &&
    Array.isArray(frame.images) && frame.images.every(p => story.art?.assets.has(p?.file) &&
      (p.quote === undefined || typeof p.quote === "string")) &&
    Array.isArray(frame.roles) && frame.roles.every(role => typeof role?.name === "string" &&
      typeof role.voice === "string" && typeof role.id === "string" &&
      (role.slot === undefined || (Number.isInteger(role.slot) && role.slot >= 0 && role.slot < slots))));
}

function checked(save,story) {
  const row = structuredClone(save?.state);
  const game = row?.game;
  if (!uuid(row?.owner) || !uuid(row?.revision) || row.edition == null)
    throw Error("Incompatible Thinking preview checkpoint.");
  checkIdentity(save?.formatVersion,{gameId:game?.id,hash:game?.hash,edition:row.edition},story,"thinking");
  if (!validPosition(game.state,story.art?.images) || !validTracks(game,story))
    throw Error("Incompatible Thinking preview checkpoint.");
  return row;
}

const audio = ref => ({kind:"audio",ref});

// Translate the native presentation once. Only opaque targets leave the kit.
function project(story,game,data) {
  const targets = new Map();
  const display = presentation(story.title,data,target => {
    const ref = randomUUID();
    targets.set(ref,target);
    return ref;
  });
  const native = display.playerView();
  const {parts,narration,soundEffect,...result} = display.result();
  const player = view(story.title,()=>undefined,game.state);
  const {illustration,reverseView} = native.location;
  const {reverse,...regions} = markers(story,game.state);
  Object.assign(player,regions);
  function media(image) {
    const {exitMarkers,objectTargets,...detail} = image;
    return {...detail,key:illustrationKey(story.hash,targets.get(image.ref).file)};
  }
  if (illustration) player.illustration = media(illustration);
  if (reverseView) player.reverseView = {...media(reverseView),exitMarkers:reverse.exitMarkers,objectTargets:reverse.objectTargets};
  if (native.ambience) player.ambience = {...audio(native.ambience.ref),key:native.ambience.key};
  for (const section of ["inventory","visibleObjects"]) {
    native[section]?.forEach((item,index) => {
      const dest = player[section][index];
      if (item.illustration) dest.illustration = item.illustration;
      if (item.narration) dest.narration = audio(item.narration);
    });
  }
  if (narration) parts[0].narration = audio(narration);
  if (soundEffect) parts[0].soundEffect = audio(soundEffect);
  for (const part of parts) if (part.role === "detail") delete part.role;
  for (const item of [...(player.visibleObjects ?? []),...player.inventory,...parts]) {
    if (item.illustration) item.illustration = media(item.illustration);
    if (item.illustration?.narration) {
      item.narration = audio(item.illustration.narration);
      delete item.illustration.narration;
    }
  }
  return {targets, player, result:{...result,parts}, active:new AbortController()};
}

/**
 * A configured host supplies the full GM transport. The UAI host persists only
 * private checkpoints and calls onCommit once after accepting a transaction.
 * @param {import("./types.js").Adventure} story
 * @param {import("./types.js").SessionOptions} options
 */
export function configuredGame(story, {provider,speech,onPlaytest}) {
  if (typeof provider?.send !== "function") throw Error("A Game Master transport is required.");
  const observe = new WeakMap();
  function createSession() {
    const lifetime = new AbortController();
    let signal, row, display;
    const source = localProvider({...provider,send:(body,deadline) => {
      const request = AbortSignal.any([signal,deadline]);
      request.throwIfAborted();
      return provider.send(body,request);
    }},speech,onPlaytest);
    const actions = sessionActions([story],source);
    function available() {
      lifetime.signal.throwIfAborted();
      if (signal) throw Error("A session operation is already in progress.");
    }
    function accept(next, command, notes) {
      const data = actions.publicGame(next.game);
      const proposed = project(story,next.game,data);
      display?.active.abort();
      display = proposed;
      row = next;
      if (onPlaytest) observe.set(session,action => {
        const phase = {start:"start",restart:"start",submit:"move",undo:"undo",redo:"restore",load:"restore"}[action];
        if (phase) return actions.observe(next.owner,next.revision,phase,
          command ?? {starting:true,story,model:source.name},next.game,data,notes);
      });
      return structuredClone(display.result);
    }
    async function play(text,options) {
      available();
      const before = row?.game;
      const command = actions.prepare(before,before ? {action:"move"} : {action:"start",story:story.id});
      if (command.error) throw Error("Move unavailable.");
      signal = options?.signal ? AbortSignal.any([options.signal,lifetime.signal]) : lifetime.signal;
      try {
        signal.throwIfAborted();
        const audit = {};
        const {next,extra} = await playPosition(before?.state,text,actions.responder(command,audit),story.art?.images);
        signal.throwIfAborted();
        const game = saveTurn(actions,before,command,next);
        const position = {game,edition:"thinking",owner:row?.owner ?? randomUUID(),revision:randomUUID()};
        return {...accept(position,command,audit.notes),...extra};
      } finally { signal = undefined; }
    }
    const session = {
      gameId:story.id, requires:needs,
      getPlayerView() {
        return structuredClone(display?.player ?? {screen:"ready",title:story.title,input:{kind:"none"}});
      },
      async start(options) {
        if (row) throw Error("This adventure has already started.");
        return play(undefined,options);
      },
      async submit(input,options) {
        if (row?.game.state.outcome !== "playing" || input?.kind !== "line" || !validMoveText(input.text))
          throw Error("Expected a valid line during play.");
        return play(input.text,options);
      },
      snapshot() {
        available();
        if (!row) throw Error("Start the adventure before saving.");
        return {formatVersion:1,state:structuredClone(row)};
      },
      restore(save) {
        available();
        return accept(checked(save,story));
      },
      async openMedia(ref,requestSignal) {
        available();
        const target = display?.targets.get(ref);
        if (!target) throw Error("Media unavailable.");
        const cancel = AbortSignal.any([requestSignal,display.active.signal]);
        cancel.throwIfAborted();
        let response;
        if (target.file) {
          const bytes = actions.picture(row.game,story.id,target.file);
          if (!bytes) throw Error("Media unavailable.");
          response = new Response(bytes,{headers:{"Content-Type":target.file.endsWith(".webm") ? "video/webm" : "image/webp"}});
        } else {
          response = await speechResponse(source,[story],row.owner,row,{action:"speak",revision:row.revision,target},cancel);
        }
        if (!response.ok || cancel.aborted) {
          await response.body?.cancel();
          cancel.throwIfAborted();
          if (response.status === 429) throw Object.assign(Error("Voice limit reached."),{code:"MEDIA_RATE_LIMIT"});
          throw Error("Media unavailable.");
        }
        return {contentType:response.headers.get("content-type"),
          body:response.body.pipeThrough(new TransformStream(),{signal:cancel})};
      },
      close() {
        lifetime.abort();
        display?.active.abort();
        observe.delete(session);
      },
    };
    return session;
  }
  return {createSession, async onCommit(session,action) {
    const record = observe.get(session);
    observe.delete(session);
    await record?.(action);
  }};
}
