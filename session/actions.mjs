import { createHash } from "node:crypto";
import { publicStoryCard } from "../adventure/story-card.ts";
import { pictureExitMarkers, pictureObjectTargets, pictureText, reverseView } from "../adventure/illustrations.mjs";
import { start, submit, undo, validMoveText } from "../engine/turns.mjs";
import { audioView, publicCaptions, savedPerformance, playtestVoices } from "./performance.mjs";
import { castBrief } from "./voice-selection.mjs";
import { playtestImages, playtestState } from "./playtest.mjs";
import { effectBrief, effectView, savedEffects, effectNotes } from "../adventure/effects.mjs";

export const digest = text => createHash("sha256").update(text).digest("hex");
export const uuid = s => typeof s === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
export function valid(p, models) {
  if (!p || !uuid(p.id) || !uuid(p.revision)) return false;
  const n = Object.keys(p).length;
  if (p.action === "undo") return n === 3;
  if (p.model !== undefined && !models.some(m => m.id === p.model)) return false;
  if (p.fast !== undefined && typeof p.fast !== "boolean") return false;
  const fields = 4 + Number(p.model !== undefined) + Number(p.fast !== undefined);
  return (p.action === "start" && typeof p.story === "string" &&
      n === fields + Number(p.playerName !== undefined) &&
      (p.playerName === undefined || (typeof p.playerName === "string" &&
        p.playerName.length <= 32 && p.playerName.isWellFormed() && !/[\x00-\x1f\x7f]/.test(p.playerName))))
    || (p.action === "move" && n === fields &&
      validMoveText(p.text));
}

export function fingerprint(p) {
  // Keep optional fields in distinct positions. A name can equal a model ID.
  return digest(JSON.stringify([p.revision,p.action,p.story,p.text,p.playerName,p.model,p.fast]));
}

// Local and hosted saves expose the same public view and use the same command rules.
export function sessionActions(stories, provider) {
  const catalog = stories.map(story => {
    // Count all playable views, including reverse views. Covers live outside this map.
    const files = [...(story.art?.assets.keys() ?? [])];
    return publicStoryCard(story, story, {
      illustrated: files.some(file => file.endsWith(".webp")),
      video: files.some(file => file.endsWith(".webm")),
      sound: !!(provider.speech || story.narration?.clips.size || story.effects?.clips.size),
    });
  });
  function publicGame(saved) {
    const story = stories.find(s => s.id === saved?.id && s.hash === saved.hash);
    const state = saved?.state;
    const reverse = story?.art ? reverseView(story,state.scene) : null;
    const imageText = story?.art ? publicCaptions(story,saved,reverse) : {};
    // Caption keys are the authorized pictures, including those with no caption.
    const loopStarts = {}, stillTimes = {};
    for (const file of Object.keys(imageText)) {
      const {loopStart,stillAt} = story.art.assets.get(file);
      if (loopStart !== undefined) loopStarts[file] = loopStart;
      if (stillAt !== undefined) stillTimes[file] = stillAt;
    }
    return story ? {
      ...audioView(story,saved,imageText,!!provider.speech),
      ...effectView(story,saved),
      ...(story.art ? {theme:story.art.theme,imageText,reverse,
        ...(Object.keys(loopStarts).length ? {loopStarts} : {}),
        ...(Object.keys(stillTimes).length ? {stillTimes} : {}),
        exitMarkers:pictureExitMarkers(story,state.scene,state.history),
        objectTargets:pictureObjectTargets(story,state.scene)} : {}),
      story:story.id, opening:state.opening,
      scene:story.art ? {...state.scene,exits:state.scene.exits.map(exit=>exit.label)} : state.scene,
      history:state.history, outcome:state.outcome,
      canUndo:!!state.checkpoints?.length, paused:!!saved.paused,
    } : null;
  }

  function view(revision,saved) {
    const game = publicGame(saved);
    return {revision, model:provider.name, models:provider.models, stories:catalog, incompatible:!!saved && !game, game};
  }

  function picture(saved, id, file) {
    if (!saved) return;
    const {id:active,hash,state} = saved;
    const story = stories.find(s => s.id === id && id === active && s.hash === hash);
    if (story?.art && Object.hasOwn(pictureText(story,state),file)) return story.art.assets.get(file).bytes;
  }

  function prepare(saved,p) {
    const model = p.action === "undo" ? undefined : p.model ?? provider.name;
    const fast = p.action === "undo" ? undefined : p.fast ?? true;
    const starting = p.action === "start";
    const playerName = starting ? p.playerName?.trim() || undefined : saved?.playerName;
    const story = stories.find(s => s.id === (starting ? p.story : saved?.id));
    if (!story) return {error:"invalid"};
    if (!starting && saved.hash !== story.hash) return {error:"expired"};
    const state = starting ? undefined : saved.state;
    if (p.action === "undo" && !state.checkpoints.length) return {error:"invalid"};
    if (p.action === "move") {
      if (saved.paused) return {error:"unverified"};
      if (state.outcome !== "playing") return {error:"invalid"};
    }
    const cast = provider.speech && castBrief(story,starting ? undefined : saved.performance,provider.speech.casting);
    const ambience = story.effects ? effectBrief(starting ? undefined : saved) : undefined;
    return {model,fast,starting,playerName,story,state,cast,ambience};
  }

  function responder(command, audit) {
    const {story,model,fast,playerName} = command;
    const narration = story.narration?.choices;
    const capture = provider.speech || narration?.length || story.effects ? (directions,effects) => {
      if (provider.speech || narration?.length) command.performance = directions;
      if (story.effects) command.effects = effects;
    } : undefined;
    if (capture) {
      capture.live = !!provider.speech;
      if (provider.speech) capture.voices = story.cast?.voices.map(({name,description})=>({name,description})) ?? [];
      if (narration?.length) capture.narration = narration;
      capture.effects = story.effects?.list;
      capture.ambience = command.ambience;
      capture.cast = command.cast;
      command.casting = provider.speech?.casting;
    }
    return provider.respond(story,audit,model,fast,playerName,capture);
  }

  function play(p, command, audit) {
    const {state,story} = command;
    if (p.action === "undo") return undo(state);
    const respond = responder(command,audit);
    if (p.action === "start") return start(respond,story.art?.images);
    return submit(state, {id:p.id, text:p.text}, respond,story.art?.images);
  }

  // Construct the whole save before replacing a player's current state.
  function save(previous, command, state) {
    const {story,playerName} = command;
    return {id:story.id, hash:story.hash, playerName, state,
      ...savedEffects(previous,command,state),
      ...savedPerformance(previous,command,state,!!provider.speech)};
  }

  async function observe(owner, revision, phase, command, saved, game, notes = null) {
    if (!provider.onPlaytest) return;
    try {
      const changed = command.starting ? null : command.state.scene.objective !== saved.state.scene.objective;
      await provider.onPlaytest({phase, turn:saved.state.turn ?? game.history.length, outcome:game.outcome,
        state:playtestState(game,changed,saved.state.solved?.length), ...playtestImages(game),
        ...playtestVoices(command.story,saved,!!provider.speech), ...effectNotes(saved), playtest:notes},
        {session:owner,story:saved.id,storyHash:saved.hash,model:command.model,revision});
    } catch {
      console.warn("Could not record private playtest notes. Your move was saved.");
    }
  }

  return {publicGame,view,picture,prepare,responder,play,save,observe};
}
