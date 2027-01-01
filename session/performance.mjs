import { createHash, randomUUID } from "node:crypto";
import { speechFailure } from "../game-server/providers/elevenlabs.mjs";
import { pictureText } from "../adventure/illustrations.mjs";
import { cues } from "../adventure/voice-manifest.mjs";
import { directors, narrator, performanceHistory, performer, resolveVoice } from "./voice-selection.mjs";
import { effectClip } from "../adventure/effects.mjs";

/** @typedef {ReturnType<typeof import("../game-server/providers/elevenlabs.mjs").createSpeech> &
 * {casting?:ReturnType<typeof import("./voice-selection.mjs").createCasting>}} Speech */

export const voiceInstructions = `

## Spoken performance
Bring the adventure to life through its voices in the spirit of the module. Make expressive use of acting directions, pacing and emotion. Remember casting and other choices that matter for continuity in your notebook.
A voice is a reusable synthetic performer. The adventure cast lists performers in "voices" with descriptions of how they sound. Use cast.narrator and keep the existing assignments in cast.characters. The narrator tells what happens. Keep that voice throughout. Give each speaking character a distinctive voice and return to the narrator after dialogue. A performance combines words, voice and acting directions. Pre-recorded narration is finished audio supplied with the adventure. Live narration is made during play. Either can use the same cast.
Optionally add "performance" to the usual JSON. Keep the displayed reply free of tags. Example:
{"performance":{"reply":[{"cue":"softly"},{"from":"Wait!","speaker":"keeper","voice":"Eldrin","cue":"whispers"},{"from":"The door","speaker":"narrator"}],"images":[{"file":"note.webp","speaker":"keeper"}]}}
The first live direction defaults to the start of the reply. For later live directions give exact starting words in "from". Use at most eight. Omit speaker for narration. For dialogue use a cast name as speaker, or a stable short character name (letters, digits, underscore or hyphen, start with a letter). On first use choose a voice from the cast or Darian (warm storyteller), Talia (gentle guide), Elowen (upbeat), Eldrin (baritone), Callum (husky) or Maisie (friendly). Optional acting cues are ${[...cues].join(", ")}.
If cast.library is true you may instead include "find" with a few descriptive keywords to search the wider voice library. If cast.designs is positive, Voice Design can create a new synthetic voice for a special character. Include "design" with 20-320 characters describing only the fictional voice's sound. This goes to an external service. Never include names, secrets, text to read, player input or real-person imitations. Give a fallback voice. Reuse the speaker name thereafter.
In performance.images, direct visible objects or handouts by "file" only when useful. Read public captions when available. For an object you may supply "quote" with a short exact description from the public reply, especially when examining it. Uncaptioned objects without such words stay silent. Preserve handouts verbatim. Never speak private instructions or undiscovered information.`;

const currentReply = state => state.history.at(-1)?.reply ?? state.opening;
const replyAt = (state,i) => i ? state.history[i-1].reply : state.opening;
export function narrationInstructions(live) {
  return `

## Pre-recorded narration
"narration" lists finished recordings. Choose one when it suits the module and the current moment. Include its exact "text" in the public reply, then select it with {"file":"name.mp3"} in performance.reply. Use filenames alone, in spoken order. Never reveal a passage before its time. Keep the reply natural even when no recording fits.
` + (live
    ? 'Mix recordings with live speech freely. The narrator reads unmarked words before and after each clip. Example with a recording of "Wait!": {"reply":"A bell rings. Wait! The door opens.","performance":{"reply":[{"cue":"softly"},{"file":"warning.mp3"},{"from":"The door","cue":"serious"}]}} Use at most eight spoken parts including gaps.'
    : 'Live speech is off. For playback, cover the entire reply with up to eight clips. Example for a recording of "Wait!": {"reply":"Wait!","performance":{"reply":[{"file":"warning.mp3"}]}}');
}

const clip = (story,file) => story.narration?.clips.get(file);
const imageClip = (story,file) => clip(story,story.narration?.images.get(file));

// Don't match "Go" inside "Gone". A repeated passage takes the next
// available occurrence, so clips cannot overlap or reorder public words.
function locate(words,text,start) {
  const left = /^[\p{L}\p{M}\p{N}_]/u;
  const right = /[\p{L}\p{M}\p{N}_]$/u;
  for (let i=words.indexOf(text,start); i>=0; i=words.indexOf(text,i+1)) {
    if (left.test(text) && right.test(words.slice(0,i))) continue;
    if (right.test(text) && left.test(words.slice(i+text.length))) continue;
    return i;
  }
  return -1;
}

function replyParts(words,choices,story,direct,live) {
  const parts = [];
  let cursor = 0, start = 0, direction;
  function gap(end) {
    if (words.slice(start,end).trim()) parts.push({offset:start,direction});
    direction = undefined;
  }
  for (const part of Array.isArray(choices) ? choices.slice(0,8) : []) {
    if (!part || typeof part!=="object" || Array.isArray(part)) continue;
    if (Object.hasOwn(part,"file")) {
      const record = clip(story,part.file);
      if (!record || record.image || Object.keys(part).length!==1) continue;
      const offset = locate(words,record.text,cursor);
      if (offset<0) continue;
      gap(offset);
      parts.push({offset,record});
      cursor = start = offset+record.text.length;
    } else if (live) {
      const from = part.from;
      const offset = typeof from==="string" && from.trim() ? words.indexOf(from,cursor) :
        !cursor && from===undefined ? 0 : -1;
      if (offset<0) continue;
      gap(offset);
      direction = part;
      start = offset;
      cursor = offset+(from?.length || 1);
    }
  }
  gap(words.length);
  // Only commit live character assignments after validating the whole layout.
  // Typographic wrappers around dialogue must not generate paid requests
  // containing only punctuation, or disable otherwise complete recordings.
  const spoken = parts.some(p=>p.record) ? parts.filter((part,i)=>part.record ||
    /[^\p{P}\s]/u.test(words.slice(part.offset,parts[i+1]?.offset))) : parts;
  if (spoken.length>8) return [{offset:0}];
  return spoken.map(({offset,record,direction})=>record ? {offset,file:record.file} :
    {offset,...(live && direct(direction))});
}

function frame(value,story,state,performance,casting,live) {
  const {roles,direct} = directors(story,performance,casting);
  const words = currentReply(state);
  const reply = replyParts(words,value?.reply,story,direct,live);
  const images = [];
  if (live && story.art) {
    const seen = new Set(performance.frames.flatMap(previous=>previous?.images.map(p=>p.file) ?? []));
    const choices = Array.isArray(value?.images) ? value.images.slice(0,34) : [];
    for (const file of Object.keys(pictureText(story,state))) {
      if (seen.has(file) || imageClip(story,file)) continue;
      const kind = story.art.images.find(i=>i.file===file)?.kind;
      if (kind!=="object" && kind!=="handout") continue;
      const part = choices.find(p=>p?.file===file);
      const quote = part?.quote;
      const quoted = kind==="object" && typeof quote==="string" && quote.length<=1000 && quote.trim() && words.includes(quote);
      if (!quoted && !story.art.assets.get(file).caption) continue;
      images.push({file,...direct(part),...(quoted && {quote})});
    }
  }
  return {reply,images,roles};
}

export function savedPerformance(saved,command,state,enabled) {
  const previous = !command.starting && saved?.performance;
  if (!enabled && !previous && !command.story.narration?.choices.length) return {};
  // Undo after loading a silent game into a speech-enabled host has no
  // recorded performance to rewind. Do not invent an empty voice track.
  const rewinding = command.state && state.history.length < command.state.history.length;
  if (rewinding && !previous) return {};
  const frames = (previous?.frames ?? []).slice(0,state.history.length+1);
  const performance = performanceHistory(previous,frames);
  // Starting with recordings alone must not bind a fallback before the host
  // first enables live speech and supplies its private cast.
  if (enabled || previous?.narratorId)
    performance.narratorId = previous?.narratorId ?? resolveVoice(command.story,narrator(command.story),command.casting);
  if (!rewinding)
    frames[state.history.length] = frame(command.performance,command.story,state,performance,command.casting,enabled);
  return {performance};
}

function segment(words,part,voice) {
  const text = words.trim().replaceAll("[","(").replaceAll("]",")");
  return {voice,text:part?.cue ? "["+part.cue+"] "+text : text};
}

function picturePart(saved,file) {
  return saved.performance?.frames.flatMap(f=>f?.images ?? []).find(p=>p.file===file);
}

// Supply only public words. Image authorization is by key, even if the
// picture has no caption. Undo removes quotes from discarded turns.
export function publicCaptions(story,saved,reverse) {
  const images = pictureText(story,saved.state,reverse);
  for (const file of Object.keys(images))
    images[file] ??= picturePart(saved,file)?.quote ?? null;
  return images;
}

export function audioView(story,saved,images,live) {
  const visible = Object.keys(images);
  const replies = (saved.performance?.frames ?? []).flatMap((frame,i)=>
    frame?.reply.length && frame.reply.every(p=>clip(story,p.file)) ? [i] : []);
  const recorded = visible.filter(file=>imageClip(story,file));
  if (!live && !recorded.length && !replies.length) return {};
  return {voice:true,
    ...(story.narration && {recordings:{images:recorded,replies,live}})};
}

export function preparedReading(story,row,casting) {
  const voice = resolveVoice(story,row.voice ?? narrator(story),casting);
  return ["prepared:"+story.id+":"+row.file,[segment(row.image ? story.art.assets.get(row.image).caption : row.text,row,voice)]];
}

// Resolve every request against the current authorized view, even a cache hit.
function resolveReading(story,saved,target) {
  if (!target || typeof target!=="object" || Array.isArray(target)) return;
  const keys = Object.keys(target).length;
  const {state,performance} = saved;
  const {reply,section,index} = target;
  const {scene} = state;
  let file;
  if (keys===1 && Number.isInteger(reply) && reply>=0 && reply<=state.history.length) {
    const words = replyAt(state,reply);
    const parts = performance?.frames[reply]?.reply;
    return {words,parts,target:{reply}};
  }
  if (keys===2 && (section==="room" || section==="inventory") && Number.isInteger(index) && index>=0) {
    const item = (section==="room" ? scene.visibleObjects : scene.inventory)?.[index];
    if (!item) return;
    if (!item.image) return {words:item.name ?? item,target:{section,index}};
    file = item.image;
  } else if (keys===1 && typeof target.image==="string") file = target.image;
  if (!story.art || !file || !Object.hasOwn(pictureText(story,state),file)) return;
  const kind = story.art.images.find(i=>i.file===file)?.kind;
  if (kind!=="object" && kind!=="handout") return;
  const record = imageClip(story,file);
  const part = picturePart(saved,file);
  const words = part?.quote ?? story.art.assets.get(file).caption;
  if (!words) return;
  return {words,parts:[record ? {offset:0,file:record.file} :
    {offset:0,speaker:part?.speaker,cue:part?.cue}],target:{image:file}};
}

const shortId = id => createHash("sha256").update(id).digest("hex").slice(0,12);
function directions(parts) {
  return parts?.length ? parts : [{offset:0}];
}
function labels(story,parts) {
  return parts.map(({offset,file,...part})=>{
    const {speaker="narrator",cue,voice} = clip(story,file) ?? part;
    return {offset,speaker,cue,voice};
  });
}

export function playtestVoices(story,saved,live) {
  if (!live && !story.narration) return {};
  const turn = saved.state.history.length;
  const frame = saved.performance?.frames[turn];
  const parts = directions(frame?.reply);
  const images = frame?.images.map(({file,speaker="narrator",cue})=>({file,speaker,cue}));
  const reply = parts.filter(p=>p.file).map(({offset,file})=>({offset,file}));
  const recorded = story.narration && story.art ? Object.keys(pictureText(story,saved.state))
    .flatMap(image=>imageClip(story,image) ? [{image,file:imageClip(story,image).file}] : []) : [];
  return {voices:{narrator:narrator(story),reply:live || reply.length===parts.length ? labels(story,parts) : [],
    ...(images?.length && {images})},...(story.narration && {narration:{reply,images:recorded}})};
}

// Once MP3 bytes have started the HTTP status cannot change. Keep only
// recent limit refusals so a dropped stream can be checked without a
// second synthesis. A different worker or an expired check returns unknown.
const interruptions = new WeakMap();
function rememberLimit(provider, id, owner, revision) {
  let pending = interruptions.get(provider);
  if (!pending) interruptions.set(provider, pending = new Map());
  if (pending.size >= 32) pending.delete(pending.keys().next().value);
  pending.set(id, {owner,revision,expires:Date.now()+60_000});
}

// Observe the bytes handed to the local preview. This makes no claim about
// the player's audio device. A late failure is different from pressing Stop.
function observeStream(result,observe) {
  const reader = result.body.getReader();
  let finished = false;
  function finish(status,error) {
    if (!finished) observe(status,error);
    finished = true;
  }
  return new Response(new ReadableStream({
    async pull(controller) {
      try {
        const {value,done} = await reader.read();
        if (done) { finish("served"); controller.close(); }
        else controller.enqueue(value);
      } catch (error) { finish(error?.status===429 ? "budget" : "failed",error); controller.error(error); }
    },
    cancel(reason) { finish("cancelled"); return reader.cancel(reason); },
  }),{headers:result.headers,status:result.status});
}

export async function speechResponse(provider,stories,owner,row,p,signal) {
  const error = status => Response.json({error:status===429 ? "budget" : "unavailable"},
    {status,headers:{"Cache-Control":"private, no-store"}});
  if (!row?.game || p?.action!=="speak" || Object.keys(p).length!==3) return error(404);
  if (!row.revision || row.revision!==p.revision) return error(409);
  if (Object.hasOwn(p,"check")) {
    const hit = interruptions.get(provider)?.get(p.check);
    return error(hit && hit.owner===owner && hit.revision===row.revision && hit.expires>Date.now() ? 429 : 404);
  }
  const saved = row.game;
  const story = stories.find(s=>s.id===saved.id && s.hash===saved.hash);
  if (!story) return error(404);
  const effect = effectClip(story,saved,p.target);
  const input = effect ? {target:{effect:p.target.effect}} : resolveReading(story,saved,p.target);
  const speech = provider.speech;
  if (!input) return error(404);
  const parts = directions(input.parts);
  const records = parts.map(p=>clip(story,p.file));
  const complete = records.every(Boolean);
  if (!effect && !speech && !complete) return error(404);
  const {performance} = saved;
  const voices = {narrator:narrator(story),target:input.target};
  const start = Date.now();
  function observe(status,failure) {
    if (!provider.onListen) return;
    try {
      const timing = {status,ms:Date.now()-start};
      const detail = speechFailure(failure);
      if (detail) voices.failure = detail;
      const log = effect ? {effects:{[p.target.effect]:effect.file,...timing}} : {voices:{...voices,...timing}};
      provider.onListen({phase:"listen",turn:saved.state.turn ?? saved.state.history.length,...log},
        {session:owner,revision:row.revision});
    } catch { console.warn("Could not record private playback observation."); }
  }
  try {
    voices.parts = labels(story,parts);
    if (effect || complete) {
      const bytes = effect ? effect.bytes : Buffer.concat(records.map(record=>record.bytes));
      voices.source="pre-recorded";
      voices.clip=shortId(bytes);
      observe("served");
      return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"audio/mpeg",
        "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"}});
    }
    const segments = await Promise.all(parts.map(async (part,i)=>records[i] ? {audio:records[i].bytes} : segment(
      input.words.slice(part.offset,parts[i+1]?.offset),part,await performer(story,performance,part,speech.casting))));
    const scope = "save:"+(performance?.id ?? owner)+":"+story.hash;
    voices.parts = voices.parts.map((part,i)=>({...part,...(records[i] ?
      {clip:shortId(records[i].bytes)} : {performer:shortId(segments[i].voice)})}));
    const mixed = records.some(Boolean);
    // Casting may have yielded while the listener left this position.
    signal?.throwIfAborted();
    const result = await speech.speak(scope,segments,source=>{
      voices.source = mixed && source==="live" ? "mixed" : source;
    });
    if (parts.length>1 && voices.source!=="cached") {
      const id = randomUUID();
      const stream = observeStream(result,(status,failure)=>{
        if (status==="budget") rememberLimit(provider,id,owner,row.revision);
        observe(status,failure);
      });
      stream.headers.set("X-Narration-Id",id);
      return stream;
    }
    return provider.onListen ? observeStream(result,observe) : result;
  } catch (failure) {
    if (signal?.aborted) { observe("cancelled"); signal.throwIfAborted(); }
    observe(failure?.status===429 ? "budget" : "failed",failure);
    return error(failure?.status===429 ? 429 : 503);
  }
}
