import { randomUUID } from "node:crypto";
import { pictureText } from "./illustrations.mjs";

// Keep provider identifiers out of the author format, model and player.
const voices = {
  Darian: "gOupLcAkjEnguROwi4oS",
  Talia: "OZ0L6eISlOejga3XjDFt",
  Elowen: "dvbL7qkNGZY1IqPGZAjM",
  Eldrin: "6WwXjDDEMyNmFG95zycZ",
  Callum: "fs2OqxduwXgp9foh2xjK",
  Maisie: "QtY3JBOUKEB5xzrRfOKc",
};
const cues = new Set(["whispers","shouts","laughs","sighs","exhales","clears throat","gasps","chuckles",
  "curious","nervous","excited","sad","angry","mischievously","softly","warmly","sarcastic","crying","serious","thoughtful"]);

export const voiceInstructions = `

## Spoken performance
Bring the adventure to life in the spirit of the module. Give characters distinctive voices. Use acting directions, pacing and emotion to make performances interesting. Follow the author's lead. Remember casting and other choices that matter for continuity in your notebook.
Add one optional top-level "performance" field to the usual JSON. Keep the reply and all displayed text free of tags. For example:
{"performance":{"reply":[{"voice":"Darian","cue":"softly"},{"from":"Wait!","voice":"Talia","cue":"whispers"}],"pictures":[{"file":"gate.webp","voice":"Darian","cue":"curious"}]}}
The first direction starts the reply. To change delivery, give the exact first few words at that point in "from". Use at most eight directions. Voices are Darian (warm storyteller), Talia (gentle guide), Elowen (upbeat), Eldrin (baritone), Callum (husky) and Maisie (friendly). Optional acting cues are ${[...cues].join(", ")}.
Give picture directions only for visible illustrations when useful. A picture normally reads its public caption. For a scene or object you can set "quote" to an exact short passage from this reply that describes it instead. Preserve handouts verbatim. Never speak private instructions or undiscovered information.`;

const direction = part => ({
  ...(typeof part?.voice === "string" && Object.hasOwn(voices,part.voice) && {voice:part.voice}),
  ...(cues.has(part?.cue) && {cue:part.cue}),
});
const currentReply = state => state.history.at(-1)?.reply ?? state.opening;

// Optional delivery is never a reason to reject or repair a move. Save only
// offsets into accepted words, known voice names, cues and authorized files.
function frame(value,story,state,frames) {
  const words = currentReply(state);
  const reply = [];
  if (Array.isArray(value?.reply)) {
    for (const part of value.reply.slice(0,8)) {
      const from = part?.from;
      const offset = !reply.length ? 0 : typeof from === "string" && from.trim()
        ? words.indexOf(from, reply.at(-1).offset+1) : -1;
      if (offset >= 0) reply.push({offset,...direction(part)});
    }
  }
  const pictures = [];
  if (story.art) {
    // Record even a default reading the first time this version of the
    // illustration appears. A change of scene art has its own filename.
    const seen = new Set(frames.flatMap(previous=>previous?.pictures.map(p=>p.file) ?? []));
    const choices = Array.isArray(value?.pictures) ? value.pictures.slice(0,34) : [];
    for (const file of Object.keys(pictureText(story,state))) {
      if (seen.has(file)) continue;
      const part = choices.find(p=>p?.file===file);
      const item = {file,...direction(part)};
      const quote = part?.quote;
      if (typeof quote === "string" && quote.length <= 1000 && quote.trim() && words.includes(quote) &&
          (state.scene.image === file || [...state.scene.visibleObjects,...state.scene.inventory].some(o=>o.image===file))) {
        item.quote = quote;
      }
      pictures.push(item);
    }
  }
  return {reply,pictures};
}

export function savedPerformance(saved,command,state,enabled) {
  const previous = !command.starting && saved?.performance;
  if (!enabled && !previous) return {};
  const frames = (previous?.frames ?? []).slice(0,state.history.length+1);
  if (command.state !== undefined && state.history.length < command.state.history.length) {
    return {performance:{id:previous?.id ?? randomUUID(),frames}};
  }
  frames[state.history.length] = frame(command.performance,command.story,state,frames);
  return {performance:{id:previous?.id ?? randomUUID(),frames}};
}

function segment(words,part) {
  // Square brackets in public text are literal, never a second direction.
  const text = words.trim().replaceAll("[","(").replaceAll("]",")");
  return {voice:voices[part?.voice] ?? voices.Darian, text:part?.cue ? "["+part.cue+"] "+text : text};
}

function reading(words,parts) {
  if (!parts?.length) return [segment(words)];
  return parts.map((part,i)=>segment(words.slice(part.offset,parts[i+1]?.offset),part))
    .filter(part=>part.text.trim());
}

function picturePart(saved,file) {
  const frames = saved.performance?.frames ?? [];
  for (let i = frames.length-1; i >= 0; i--) {
    const part = frames[i]?.pictures.find(p=>p.file===file);
    if (part) return part;
  }
}

export function spokenWithReply(saved,images) {
  const words = currentReply(saved.state);
  return Object.keys(images).filter(file=>words.includes(picturePart(saved,file)?.quote ?? images[file]));
}

export function preparedReading(story,file) {
  return ["picture:"+story.hash+":"+file, [segment(story.art.assets.get(file).alt)]];
}

// Never accept words, voice IDs or a path from a browser. Resolve each request
// against the current, hash-checked save, even for a fully cached performance.
export function resolveReading(story,saved,target,speech,owner) {
  if (!target || typeof target !== "object" || Array.isArray(target)) return;
  const keys = Object.keys(target).length;
  const {state,performance} = saved;
  const scene = state.scene;
  const scope = "save:"+(performance?.id ?? owner)+":"+story.hash;
  const {reply,section,index} = target;
  let file;
  if (keys===1 && Number.isInteger(reply) && reply>=0 && reply<=state.history.length) {
    const words = reply ? state.history[reply-1].reply : state.opening;
    return [scope,reading(words,performance?.frames[reply]?.reply)];
  } else if (keys===2 && (section==="room" || section==="inventory") && Number.isInteger(index) && index>=0) {
    const item = (section==="room" ? scene.visibleObjects : scene.inventory)?.[index];
    if (!item) return;
    if (!item.image) return [scope,[segment(item.name ?? item)]];
    file = item.image;
  } else if (keys===1 && target.location===true) {
    if (!scene.image) return [scope,[segment(scene.description)]];
    file = scene.image;
  } else if (keys===1 && typeof target.image==="string") file = target.image;
  if (!story.art || !file || !Object.hasOwn(pictureText(story,state),file)) return;
  const part = picturePart(saved,file);
  const prepared = preparedReading(story,file);
  if (!part?.quote && !part?.cue && (!part?.voice || part.voice==="Darian") && speech.has(...prepared)) return prepared;
  return [scope,[segment(part?.quote ?? story.art.assets.get(file).alt,part)]];
}

export async function speechResponse(provider,stories,owner,row,p) {
  const error = status => Response.json({error:status===429 ? "budget" : "unavailable"},
    {status,headers:{"Cache-Control":"private, no-store"}});
  if (!provider.speech || !row?.game || p?.action!=="speak" || Object.keys(p).length!==3) return error(404);
  if (!row.revision || row.revision!==p.revision) return error(409);
  const story = stories.find(s=>s.id===row.game.id && s.hash===row.game.hash);
  if (!story) return error(404);
  try {
    const input = resolveReading(story,row.game,p.target,provider.speech,owner);
    if (!input) return error(404);
    return await provider.speech.speak(...input);
  } catch (failure) {
    return error(failure?.status===429 ? 429 : 503);
  }
}
