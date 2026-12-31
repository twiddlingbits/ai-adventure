import { existsSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { validScene } from "../../engine/thinking/session.mjs";
import { notebookLimit } from "../../engine/thinking/notebook-edits.mjs";
import { presentation } from "../../player/shared/game-view.mjs";
import { sessionActions, valid, uuid } from "./session-actions.mjs";
import { localProvider } from "./local-provider.mjs";
import { speechResponse } from "./voice.mjs";

/** @returns {{type:"thinking", version:string}} */
export function aboutEngine() {
  const source = new URL("../../toolkit/package.json",import.meta.url);
  const manifest = existsSync(source) ? source : new URL("../../package.json",import.meta.url);
  const {version} = JSON.parse(readFileSync(manifest,"utf8"));
  return {type:"thinking",version};
}

// Private saves are trusted host data, never accepted from a player request.
// Validate identity, history and the rewind points before swapping sessions.
function readSave(value, adventure) {
  const copy = structuredClone(value);
  const {version,game} = copy ?? {};
  const state = game?.state;
  const images = adventure.art?.images;
  const text = (s,n) => typeof s==="string" && !!s.trim() && s.length<=n;
  const snapshot = s => s && typeof s.memory==="string" && s.memory.length<=notebookLimit &&
    validScene(s.scene,images) && ["playing","won","lost"].includes(s.outcome);
  const asset = (file,kind) => images?.some(i=>i.file===file && i.kind===kind);
  if (version!==1 || game?.id!==adventure.id || game.hash!==adventure.hash || !snapshot(state) ||
    !text(state.opening,4000) || !Array.isArray(state.history) || state.history.length>100 ||
    !Array.isArray(state.ids) || state.ids.length!==state.history.length ||
    new Set(state.ids).size!==state.ids.length || !state.ids.every(uuid) ||
    !state.history.every(t=>t && text(t.text,1000) && text(t.reply,4000) &&
      (t.handout==null || asset(t.handout,"handout")) &&
      (!t.examined || (text(t.examined.name,160) && asset(t.examined.image,"object"))) &&
      (!t.newlySolved || (Array.isArray(t.newlySolved) && t.newlySolved.every(name=>text(name,80))))) ||
    !Array.isArray(state.checkpoints) || !state.checkpoints.every((c,i,list)=>snapshot(c) &&
      c.outcome==="playing" && Number.isInteger(c.length) && c.length>(list[i-1]?.length ?? -1) &&
      c.length<state.history.length) ||
    [game.performance,game.soundtrack].some(track=>track && (!Array.isArray(track.frames) ||
      track.frames.length!==state.history.length+1))) throw Error("Invalid or incompatible Thinking save.");
  return game;
}

/**
 * One trusted playthrough. The same validated action path powers the web service.
 * @param {import("./host-interface.js").Adventure} adventure
 * @param {import("./host-interface.js").SessionOptions} options
 * @returns {import("./host-interface.js").GameSession}
 */
export function createSession(adventure, {provider, speech, onPlaytest}) {
  const source = localProvider(provider,speech,onPlaytest);
  const actions = sessionActions([adventure],source);
  const owner = randomUUID();
  let current = project(null);
  let pending = false;
  function available() {
    if (pending) throw Error("A move is already in progress.");
  }

  // Issue references only for public media in this revision. An old reference
  // cannot play the new scene's effect or a handout withdrawn by Undo.
  function project(game) {
    const revision = randomUUID();
    const references = new Map(), issued = new Map();
    function reference(target) {
      const key = JSON.stringify(target);
      if (issued.has(key)) return issued.get(key);
      const ref = randomUUID();
      issued.set(key,ref);
      references.set(ref,target);
      return ref;
    }
    if (!game) {
      const view = {screen:"title",title:adventure.title};
      if (adventure.coverBytes) view.illustration = {kind:"image",ref:reference({cover:true})};
      return {game,revision,references,view,entries:[]};
    }
    const data = actions.publicGame(game);
    const display = presentation(adventure.title,data,reference);
    const view = display.playerView();
    const entries = Array.from({length:data.history.length+1},(_,i)=>display.entry(i));
    return {game,revision,references,view,entries,data,display};
  }

  function prepare(action,text) {
    const request = {action,id:randomUUID(),revision:current.revision,
      ...(action==="start" ? {story:adventure.id} : action==="move" ? {text} : {})};
    if (!valid(request,source.models)) throw Error("Enter a move of 1 to 1,000 characters.");
    const command = actions.prepare(current.game,request);
    if (command.error) throw Error(command.error==="limit" ? "Move limit reached." : "Move unavailable.");
    return {request,command};
  }

  function accept(command,state) {
    const next = project(actions.save(current.game,command,state));
    current = next;
    return next;
  }

  async function play(action,text) {
    available();
    const {request,command} = prepare(action,text);
    pending = true;
    try {
      const audit = {};
      const state = await actions.play(request,command,audit);
      const next = accept(command,state);
      const result = next.display.result();
      if (action==="move") result.createsUndoPoint = state.checkpoints.length>command.state.checkpoints.length;
      await actions.observe(owner,next.revision,action,command,next.game,next.data,audit.notes);
      return result;
    } finally { pending = false; }
  }

  return {
    gameId:adventure.id,
    getPlayerView:()=>structuredClone(current.view),
    getTranscript:()=>structuredClone(current.entries),
    async start() {
      available();
      if (current.game) return {status:"blocked",parts:[]};
      return play("start");
    },
    async execute(prose) {
      available();
      if (!current.game || current.view.screen==="end")
        return {status:"blocked",parts:[],createsUndoPoint:false};
      return play("move",prose);
    },
    reset:()=>play("start"),
    undo() {
      available();
      if (!current.view.canUndo) return {status:"blocked",parts:[]};
      const {request,command} = prepare("undo");
      const next = accept(command,actions.play(request,command));
      void actions.observe(owner,next.revision,"undo",command,next.game,next.data);
      return {status:"ok",parts:[]};
    },
    snapshot() {
      available();
      if (!current.game) throw Error("Start the adventure before saving.");
      return {version:1,game:structuredClone(current.game)};
    },
    restore(save) {
      available();
      current = project(readSave(save,adventure));
      void actions.observe(owner,current.revision,"restore",
        {starting:true,story:adventure,model:source.name},current.game,current.data);
      return {status:"ok",parts:[]};
    },
    async openMedia(ref) {
      const row = current;
      const target = row.references.get(ref);
      if (!target) throw Error("Media unavailable.");
      if (target.cover || target.file) {
        const bytes = target.cover ? adventure.coverBytes : actions.picture(row.game,adventure.id,target.file);
        if (!bytes) throw Error("Media unavailable.");
        return {contentType:target.file?.endsWith(".webm") ? "video/webm" : "image/webp",
          body:new Response(new Uint8Array(bytes)).body};
      }
      const audio = await speechResponse(source,[adventure],owner,row,{action:"speak",revision:row.revision,target});
      if (!audio.ok || current!==row) {
        await audio.body?.cancel();
        throw Error("Audio unavailable.");
      }
      return {contentType:"audio/mpeg",body:audio.body};
    },
  };
}
