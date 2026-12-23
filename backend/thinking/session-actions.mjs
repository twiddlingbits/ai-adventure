import { createHash } from "node:crypto";
import { pictureExitMarkers, pictureObjectTargets, pictureText, reverseView } from "./illustrations.mjs";
import { fresh, submit, undo } from "../../engine/thinking/session.mjs";

export const digest = text => createHash("sha256").update(text).digest("hex");
export const uuid = s => typeof s === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
export function valid(p, models) {
  if (!p || !uuid(p.id) || !uuid(p.revision)) return false;
  const n = Object.keys(p).length;
  return (p.action === "undo" && n === 3)
    || (p.action === "start" && typeof p.story === "string" &&
      n === 4 + Number(p.playerName !== undefined) &&
      (p.playerName === undefined || (typeof p.playerName === "string" &&
        p.playerName.length <= 32 && p.playerName.isWellFormed() && !/[\x00-\x1f\x7f]/.test(p.playerName))))
    || (p.action === "move" &&
      n === 4 + Number(p.model !== undefined) + Number(p.fast !== undefined) &&
      (p.model === undefined || models.some(m => m.id === p.model)) &&
      (p.fast === undefined || typeof p.fast === "boolean") &&
      typeof p.text === "string" &&
      p.text.length <= 1000 && p.text.trim().length > 0 && p.text.isWellFormed() && !p.text.includes("\0"));
}

export function fingerprint(p) {
  // A retry must identify the original selection, even after a refresh.
  const fields = [p.revision,p.action,p.story,p.text];
  if (p.playerName !== undefined) fields.push(p.playerName);
  if (p.model !== undefined) fields.push(p.model);
  if (p.fast !== undefined) fields.push(p.fast);
  return digest(JSON.stringify(fields));
}

// Local and hosted saves expose the same public view and use the same command rules.
export function browserActions(stories, provider) {
  const catalog = stories.map(({id,title,description,cover,difficulty,duration,art}) =>
    ({id,title,description,cover,difficulty,duration,illustrated:!!art}));
  function view(revision,saved) {
    const story = stories.find(s => s.id === saved?.id && s.hash === saved.hash);
    const state = saved?.state;
    const reverse = story?.art ? reverseView(story,state.scene) : null;
    return {revision, model:provider.name, models:provider.models, stories:catalog, incompatible:!!saved && !story, game:story ? {
      ...(story.art ? {theme:story.art.theme,imageText:pictureText(story,state,reverse),reverse,
        exitMarkers:pictureExitMarkers(story,state.scene,state.history),
        objectTargets:pictureObjectTargets(story,state.scene)} : {}),
      story:story.id, opening:story.opening,
      scene:story.art ? {...state.scene,exits:state.scene.exits.map(exit=>exit.label)} : state.scene,
      history:state.history, outcome:state.outcome,
      canUndo:state.checkpoints.length > 0, paused:!!saved.paused,
    } : null};
  }

  function picture(saved, id, file) {
    if (!saved) return;
    const {id:active,hash,state} = saved;
    const story = stories.find(s => s.id === id && id === active && s.hash === hash);
    if (story?.art && Object.hasOwn(pictureText(story,state),file)) return story.art.assets.get(file).bytes;
  }

  function prepare(saved,p) {
    const model = p.action === "move" ? p.model ?? provider.name : undefined;
    const fast = p.action === "move" ? p.fast ?? true : undefined;
    const starting = p.action === "start";
    const playerName = starting ? p.playerName?.trim() || undefined : saved?.playerName;
    const story = stories.find(s => s.id === (starting ? p.story : saved?.id));
    if (!story) return {error:"invalid"};
    if (!starting && saved.hash !== story.hash) return {error:"expired"};
    const state = starting ? fresh(story.scene,story.art?.images) : saved.state;
    if (p.action === "undo" && !state.checkpoints.length) return {error:"invalid"};
    if (p.action === "move") {
      if (saved.paused) return {error:"unverified"};
      if (state.outcome !== "playing") return {error:"invalid"};
      if (state.history.length >= 100) return {error:"limit"};
    }
    return {model,fast,starting,playerName,story,state};
  }

  function play(p, {state,story,model,fast,playerName}, audit) {
    if (p.action === "undo") return undo(state);
    if (p.action === "move")
      return submit(state, {id:p.id, text:p.text}, provider.respond(story,audit,model,fast,playerName),story.art?.images);
    return state;
  }

  return {view,picture,prepare,play};
}
