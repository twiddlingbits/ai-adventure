import { createHash } from "node:crypto";
import { pictureText } from "./illustrations.mjs";
import { cues, readingList } from "./cast.mjs";
import { directors, narrator, performanceHistory, performer, resolveVoice } from "./casting.mjs";
import { effectClip } from "./effects.mjs";

/** @typedef {ReturnType<typeof import("../providers/elevenlabs.mjs").createSpeech> &
 * {casting?:ReturnType<typeof import("./casting.mjs").createCasting>}} Speech */

export const voiceInstructions = `

## Spoken performance
Bring the adventure to life through its voices in the spirit of the module. Make expressive use of acting directions, pacing and emotion. Remember casting and other choices that matter for continuity in your notebook.
A voice is a reusable synthetic performer. The adventure cast lists performers in "voices" with descriptions of how they sound. Use cast.narrator and keep the existing assignments in cast.characters. The narrator tells what happens. Keep that voice throughout. Give each speaking character a distinctive voice and return to the narrator after dialogue. A performance combines words, voice and acting directions. Pre-recorded narration is finished audio supplied with the adventure. Live narration is made during play. Either can use the same cast.
Optionally add "performance" to the usual JSON. Keep the displayed reply free of tags. Example:
{"performance":{"reply":[{"cue":"softly"},{"from":"Wait!","speaker":"keeper","voice":"Eldrin","cue":"whispers"},{"from":"The door","speaker":"narrator"}],"images":[{"file":"note.webp","speaker":"keeper"}]}}
The first direction starts the reply. For later directions give exact starting words in "from". Use at most eight. Omit speaker for narration. For dialogue use a cast name as speaker, or a stable short character name (letters, digits, underscore or hyphen, start with a letter). On first use choose a voice from the cast or Darian (warm storyteller), Talia (gentle guide), Elowen (upbeat), Eldrin (baritone), Callum (husky) or Maisie (friendly). Optional acting cues are ${[...cues].join(", ")}.
If cast.library is true you may instead include "find" with a few descriptive keywords to search the wider voice library. If cast.designs is positive, Voice Design can create a new synthetic voice for a special character. Include "design" with 20-320 characters describing only the fictional voice's sound. This goes to an external service. Never include names, secrets, text to read, player input or real-person imitations. Give a fallback voice. Reuse the speaker name thereafter.
In performance.images, direct visible objects or handouts by "file" only when useful. They normally read their public captions. For objects "quote" may select a short exact description from the accepted reply. Preserve handouts verbatim. Never speak private instructions or undiscovered information.`;

const currentReply = state => state.history.at(-1)?.reply ?? state.opening;
const replyAt = (state,i) => i ? state.history[i-1].reply : state.opening;
const clip = (story,key) => story.recordings?.get(key);

function frame(value,story,state,performance,casting) {
  const {roles,direct} = directors(story,performance,casting);
  const words = currentReply(state);
  const reply = [];
  if (!story.cast?.readings.some(row=>row.text===words) && Array.isArray(value?.reply)) {
    for (const part of value.reply.slice(0,8)) {
      const from = part?.from;
      const offset = !reply.length ? 0 : typeof from==="string" && from.trim()
        ? words.indexOf(from,reply.at(-1).offset+1) : -1;
      if (offset>=0) reply.push({offset,...direct(part)});
    }
  }
  const images = [];
  if (story.art) {
    const seen = new Set(performance.frames.flatMap(previous=>previous?.images.map(p=>p.file) ?? []));
    const choices = Array.isArray(value?.images) ? value.images.slice(0,34) : [];
    for (const file of Object.keys(pictureText(story,state))) {
      if (seen.has(file) || clip(story,"image:"+file) || story.cast?.readings.some(r=>r.image===file)) continue;
      const kind = story.art.images.find(i=>i.file===file)?.kind;
      if (kind!=="object" && kind!=="handout") continue;
      const part = choices.find(p=>p?.file===file);
      const item = {file,...direct(part)};
      const quote = part?.quote;
      if (kind==="object" && typeof quote==="string" && quote.length<=1000 && quote.trim() && words.includes(quote))
        item.quote = quote;
      images.push(item);
    }
  }
  return {reply,images,roles};
}

export function savedPerformance(saved,command,state,enabled) {
  const previous = !command.starting && saved?.performance;
  if (!enabled && !previous) return {};
  const frames = (previous?.frames ?? []).slice(0,state.history.length+1);
  const performance = performanceHistory(previous,frames);
  performance.narratorId = previous?.narratorId ?? resolveVoice(command.story,narrator(command.story),command.casting);
  if (!(command.state && state.history.length < command.state.history.length))
    frames[state.history.length] = frame(command.performance,command.story,state,performance,command.casting);
  return {performance};
}

function segment(words,part,voice) {
  const text = words.trim().replaceAll("[","(").replaceAll("]",")");
  return {voice,text:part?.cue ? "["+part.cue+"] "+text : text};
}

function picturePart(saved,file) {
  return saved.performance?.frames.flatMap(f=>f?.images ?? []).find(p=>p.file===file);
}

export function audioView(story,saved,images,live) {
  const {state} = saved;
  const visible = Object.keys(images);
  const replies = [state.opening,...state.history.map(h=>h.reply)]
    .flatMap((text,i)=>clip(story,"reply:"+text) ? [i] : []);
  const recorded = visible.filter(file=>clip(story,"image:"+file));
  if (!live && !recorded.length && !replies.length) return {};
  return {voice:true,spokenWithReply:visible.filter(file=>
    currentReply(state).includes(picturePart(saved,file)?.quote ?? images[file])),
    ...(story.recordings?.size && {recordings:{images:recorded,replies,live}})};
}

export function preparedReading(story,row,casting) {
  if (typeof row==="string") row=readingList(story).find(r=>r.image===row);
  const voice = resolveVoice(story,row.voice,casting);
  return ["prepared:"+story.id+":"+row.file,[segment(row.text,row,voice)]];
}

function authored(story,row) {
  return {offset:0,voice:row.voice,cue:row.cue,speaker:row.voice===narrator(story) ? "narrator" : row.voice};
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
    const prepared = story.cast?.readings.some(row=>row.text===words) && readingList(story).find(r=>!r.image && r.text===words);
    return {words,prepared,parts:prepared ? [authored(story,prepared)] : performance?.frames[reply]?.reply,
      record:clip(story,"reply:"+words),target:{reply}};
  }
  if (keys===2 && (section==="room" || section==="inventory") && Number.isInteger(index) && index>=0) {
    const item = (section==="room" ? scene.visibleObjects : scene.inventory)?.[index];
    if (!item) return;
    if (!item.image) return {words:item.name ?? item,target:{section,index}};
    file = item.image;
  } else if (keys===1 && typeof target.image==="string") file = target.image;
  if (!story.art || !file || !Object.hasOwn(pictureText(story,state),file)) return;
  const row = readingList(story).find(r=>r.image===file);
  if (!row) return;
  const part = picturePart(saved,file);
  const directed = part?.quote || part?.speaker || part?.cue;
  return {words:part?.quote ?? row.text,parts:directed ? [{offset:0,...part}] : [authored(story,row)],
    prepared:!directed && row,record:clip(story,"image:"+file),target:{image:file}};
}

const shortId = id => createHash("sha256").update(id).digest("hex").slice(0,12);
function directions(parts) {
  return parts?.length ? parts : [{offset:0}];
}
function labels(parts) {
  return directions(parts).map(({offset,speaker="narrator",cue,voice})=>({offset,speaker,cue,voice}));
}

export function playtestVoices(story,saved,live) {
  const turn = saved.state.history.length;
  const reading = resolveReading(story,saved,{reply:turn});
  if (!live && !story.recordings?.size) return {};
  // Only log live directions. Quoted story text and host bindings stay out.
  const images = saved.performance?.frames[turn]?.images.map(({file,speaker="narrator",cue})=>({file,speaker,cue}));
  return {voices:{narrator:narrator(story),reply:reading.record ? labels([reading.record]) :
    live ? labels(reading.parts) : [],...(images?.length && {images})}};
}

// Observe the bytes handed to the local preview. This makes no claim about
// the player's audio device. A late failure is different from pressing Stop.
function observeStream(result,observe) {
  const reader = result.body.getReader();
  let finished = false;
  function finish(status) {
    if (!finished) observe(status);
    finished = true;
  }
  return new Response(new ReadableStream({
    async pull(controller) {
      try {
        const {value,done} = await reader.read();
        if (done) { finish("served"); controller.close(); }
        else controller.enqueue(value);
      } catch (error) { finish("failed"); controller.error(error); }
    },
    cancel(reason) { finish("cancelled"); return reader.cancel(reason); },
  }),{headers:result.headers,status:result.status});
}

export async function speechResponse(provider,stories,owner,row,p) {
  const error = status => Response.json({error:status===429 ? "budget" : "unavailable"},
    {status,headers:{"Cache-Control":"private, no-store"}});
  if (!row?.game || p?.action!=="speak" || Object.keys(p).length!==3) return error(404);
  if (!row.revision || row.revision!==p.revision) return error(409);
  const saved = row.game;
  const story = stories.find(s=>s.id===saved.id && s.hash===saved.hash);
  if (!story) return error(404);
  const effect = effectClip(story,saved,p.target);
  const input = effect ? {target:{effect:p.target.effect},record:effect} : resolveReading(story,saved,p.target);
  const speech = provider.speech;
  if (!input || (!speech && !input.record)) return error(404);
  const {performance} = saved;
  const voices = {narrator:narrator(story),target:input.target};
  const start = Date.now();
  function observe(status) {
    if (!provider.onListen) return;
    try {
      const timing = {status,ms:Date.now()-start};
      const log = effect ? {effects:{[p.target.effect]:effect.file,...timing}} : {voices:{...voices,...timing}};
      provider.onListen({phase:"listen",turn:saved.state.history.length,...log},
        {session:owner,revision:row.revision});
    } catch { console.warn("Could not record private playback observation."); }
  }
  try {
    if (input.record) {
      voices.source="pre-recorded";
      voices.parts=labels([input.record]);
      voices.clip=shortId(input.record.bytes);
      observe("served");
      return new Response(new Uint8Array(input.record.bytes),{headers:{"Content-Type":"audio/mpeg",
        "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"}});
    }
    const parts = directions(input.parts);
    const segments = await Promise.all(parts.map(async (part,i)=>segment(
      input.words.slice(part.offset,parts[i+1]?.offset),part,await performer(story,performance,part,speech.casting))));
    let scope = "save:"+(performance?.id ?? owner)+":"+story.hash;
    if (input.prepared) {
      const [prepared] = preparedReading(story,input.prepared,speech.casting);
      if (speech.has(prepared,segments)) scope=prepared;
    }
    voices.parts = labels(parts).map((part,i)=>({...part,performer:shortId(segments[i].voice)}));
    voices.source = speech.has(scope,segments) ? "cached" : "live";
    const result = await speech.speak(scope,segments,source=>{ voices.source=source; });
    return provider.onListen ? observeStream(result,observe) : result;
  } catch (failure) {
    observe(failure?.status===429 ? "budget" : "failed");
    return error(failure?.status===429 ? 429 : 503);
  }
}
