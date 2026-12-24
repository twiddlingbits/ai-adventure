import { createHash, randomUUID } from "node:crypto";
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { sourceFile } from "../shared/adventure-folder.mjs";
import { checkClip } from "./cast.mjs";

export const effectInstructions = `

## Sound effects
The author offers sound effects in "effects". Choose them by name when they bring the module to life. A looping effect is ambience. A short event happens once. Optionally add "sounds" to the usual JSON, for example {"sounds":{"ambience":"wind","event":"clink"}}. Use only supplied names and sounds the player could hear now. Omitted ambience continues in the same location. Use null to stop it. Keep essential clues in the reply. Silence is fine.`;


export const validEffectName = name => typeof name==="string" && /^[a-z][a-z0-9-]{0,47}$/.test(name)
  && !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(name);
const stat = path=>lstatSync(path,{throwIfNoEntry:false});

// The author explicitly lists approved recordings. Unlisted experiments stay out.
export function withEffects(story,directory) {
  const folder = join(directory,"effects");
  const info = stat(folder);
  if (!info) return story;
  if (!info.isDirectory()) throw Error("Expected a local effects directory.");
  const manifest = stat(join(folder,"effects.json"));
  if (!manifest) return story;
  if (manifest.size>64*1024 || manifest.nlink!==1) throw Error("Invalid effects.json.");
  const source = sourceFile(folder,"effects.json");
  const list = JSON.parse(source);
  if (!Array.isArray(list) || !list.length || list.length>32) throw Error("List 1 to 32 approved sounds in effects.json.");
  const hash = createHash("sha256").update(story.hash).update(JSON.stringify(list));
  const clips = new Map();
  let total=0;
  for (const item of list) {
    const {name,description,loop=false} = item ?? {};
    if (!validEffectName(name) || clips.has(name) || typeof loop!=="boolean" ||
        typeof description!=="string" || !description.trim() || !description.isWellFormed() ||
        description.length>240 || /[\p{Cc}\p{Bidi_Control}]/u.test(description) ||
        Object.keys(item).some(k=>!["name","description","loop"].includes(k)))
      throw Error("Each effect needs a unique lowercase name, a short description and an optional boolean loop.");
    const file = name+".mp3";
    const data = stat(join(folder,file));
    if (!data?.isFile() || data.nlink!==1 || data.size>1024*1024 || (total+=data.size)>16*1024*1024)
      throw Error("Check effects/"+file+". Use local MP3s up to 1 MiB each and 16 MiB total.");
    const bytes = sourceFile(folder,file);
    checkClip(bytes);
    hash.update(file).update(bytes);
    clips.set(name,{file,bytes,loop});
  }
  return {...story,hash:hash.digest("hex"),effects:{list,clips}};
}

function current(saved) {
  return saved?.soundtrack?.frames[saved.state.history.length];
}

// A cue belongs to an accepted turn. No new model request, provider request,
// inventory check or fictional state change can result from listening.
export function savedEffects(saved,command,state) {
  const collection = command.story.effects;
  if (!collection) return {};
  const previous = command.starting ? undefined : saved?.soundtrack;
  const turn = state.history.length;
  const frames = (previous?.frames ?? []).slice(0,turn+1);
  const soundtrack = {id:previous?.id ?? randomUUID(),frames};
  if (command.state && turn<command.state.history.length) {
    // Undo restores the old ambience but is not a new occurrence of its event.
    frames[turn]={ambience:frames[turn]?.ambience ?? null,event:null};
    return {soundtrack};
  }
  const choice = command.sounds;
  const event = collection.clips.get(choice?.event)?.loop===false ? choice.event : null;
  const keep = command.state?.scene.location===state.scene.location && choice?.ambience===undefined;
  const ambience = state.outcome!=="playing" ? null : keep ? frames[turn-1]?.ambience ?? null :
    collection.clips.get(choice?.ambience)?.loop===true ? choice.ambience : null;
  frames[turn]={ambience,event};
  return {soundtrack};
}

export function effectView(story,saved) {
  if (!story.effects) return {};
  const {ambience,event} = current(saved) ?? {};
  // The player can keep the same loop running across a turn without knowing
  // the file name, description, other available choices or private run ID.
  return {effects:{ambience:ambience ? createHash("sha256").update(saved.soundtrack.id+":"+ambience)
    .digest("hex").slice(0,24) : null,event:!!event}};
}

export function effectBrief(saved) {
  return current(saved)?.ambience ?? null;
}

export function effectNotes(saved) {
  const frame = current(saved);
  return frame ? {effects:frame} : {};
}

export function effectClip(story,saved,target) {
  if (!target || Object.keys(target).length!==1 || !["ambience","event"].includes(target.effect)) return;
  const name = current(saved)?.[target.effect];
  const clip = name && story.effects?.clips.get(name);
  if (!clip || clip.loop!==(target.effect==="ambience")) return;
  return {name,bytes:clip.bytes};
}
