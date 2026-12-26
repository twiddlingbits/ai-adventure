import { createHash, randomUUID } from "node:crypto";
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { sourceFile } from "../shared/adventure-folder.mjs";
import { checkClip, mediaLine, mediaFile } from "./media.mjs";

export const effectInstructions = `

## Sound effects
Choose music and sounds from "effects" in the spirit of the module. There is one background loop ("ambience") for music or environmental sound and one single-play "event". Use the private descriptions to choose. Optionally add {"effects":{"ambience":"wind.mp3","event":"clink.mp3"}} to the usual response. Choose exact filenames of the matching kind. The current "ambience" continues in the same location if omitted. For a group of scenes select the same file again on entering each new location. It continues without restarting. Omit it on leaving the group, set it to null for silence or choose a different loop. Keep clues in the text and respect what has actually happened.`;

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
  const source = JSON.parse(sourceFile(folder,"effects.json"));
  const list = source?.effects;
  if (!Array.isArray(list) || Object.keys(source).length!==1 || !list.length || list.length>32)
    throw Error("Use an object with an effects list of 1 to 32 entries in effects/effects.json.");
  const hash = createHash("sha256").update(story.hash).update("effects\0").update(JSON.stringify(source));
  const clips = new Map();
  let total=0;
  for (const item of list) {
    const {file,kind,description} = item ?? {};
    if (!mediaFile(file,".mp3") || clips.has(file) ||
        !["ambience","event"].includes(kind) || !mediaLine(description) || Object.keys(item).length!==3)
      throw Error("Each sound effect needs a unique lowercase MP3 file, kind ambience or event, and a one-line description up to 320 characters.");
    const data = stat(join(folder,file));
    const limit = (kind==="ambience" ? 10 : 1)*1024*1024;
    if (!data?.isFile() || data.nlink!==1 || data.size>limit || (total+=data.size)>32*1024*1024)
      throw Error("Check effects/"+file+". Use local MP3s up to 10 MiB per background, 1 MiB per event and 32 MiB total.");
    const bytes = sourceFile(folder,file);
    checkClip(bytes,"effect",limit);
    hash.update(file).update(bytes);
    clips.set(file,{file,bytes,kind});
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
  const choice = command.effects;
  const event = collection.clips.get(choice?.event)?.kind==="event" ? choice.event : null;
  const keep = command.state?.scene.location===state.scene.location && choice?.ambience===undefined;
  const ambience = state.outcome!=="playing" ? null : keep ? frames[turn-1]?.ambience ?? null :
    collection.clips.get(choice?.ambience)?.kind==="ambience" ? choice.ambience : null;
  frames[turn]={ambience,event};
  return {soundtrack};
}

export function effectView(story,saved) {
  if (!story.effects) return {};
  const {ambience,event} = current(saved) ?? {};
  // The player can keep the same loop running across scenes without knowing
  // the file name, description, other available choices or private run ID.
  return {effects:{
    hasBackground:story.effects.list.some(item => item.kind === "ambience"),
    hasEvents:story.effects.list.some(item => item.kind === "event"),
    ambience:ambience ? createHash("sha256").update(saved.soundtrack.id+":"+ambience)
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
  const file = current(saved)?.[target.effect];
  const clip = file && story.effects?.clips.get(file);
  if (clip?.kind===target.effect) return clip;
}
