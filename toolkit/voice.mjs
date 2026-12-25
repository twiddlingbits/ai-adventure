import { join } from "node:path";
import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { createSpeech } from "../game-server/providers/elevenlabs.mjs";
import { readThinkingFolder } from "../game-server/thinking/folder.mjs";
import { checkClip } from "../game-server/thinking/media.mjs";
import { preparedReading } from "../game-server/thinking/voice.mjs";
import { key, localCasting, voiceHome } from "./casting.mjs";

function localSpeech(dir,apiKey,design) {
  return {...createSpeech({apiKey,directory:join(voiceHome(dir),"speech")}),casting:localCasting(dir,design)};
}

// One provider per host, shared across all sessions and revisions.
export function openSpeech(dir,design=false) {
  const apiKey = key(dir);
  if (!apiKey) throw Error("Set ELEVENLABS_API_KEY in the server environment or the adventure's private .env to enable speech.");
  console.error("Speech enabled. ElevenLabs receives spoken text and acting cues. Limit 10,000 input characters and 100 requests per run.");
  return localSpeech(dir,apiKey,design);
}

export async function prepareVoice(dir,{file,generate,export:publish},speech) {
  const story = readThinkingFolder(dir,true,{preparingNarration:true});
  const selected = story.narration?.list.filter(row=>file===undefined || row.file===file);
  if (!selected?.length) throw Error("Select an MP3 by --file from narration/narration.json.");
  const provider = speech ?? (generate ? openSpeech(dir) : localSpeech(dir));
  const batch = selected.filter(row=>!story.narration.clips.has(row.file))
    .map(row=>({row,args:preparedReading(story,row,provider.casting)}));
  const pending = batch.filter(({args})=>!provider.has(...args));
  const characters = pending.reduce((n,{args})=>n+args[1][0].text.length,0);
  console.log(selected.length-pending.length+" ready, "+pending.length+" new readings ("+characters+" input characters).");
  if (pending.length && !generate) {
    if (publish) throw Error("Generate the missing readings before export.");
    return console.log("Add --generate to send these public words and cues to ElevenLabs for paid speech.");
  }
  if (characters>10000 || pending.length>100)
    throw Error("This batch exceeds the preview limit. Select an individual --file.");
  const folder = join(dir,"narration");
  let total = [...story.narration.clips.values()].reduce((n,r)=>n+r.bytes.length,0);
  for (const {row,args} of publish ? batch : pending) {
    const result = await provider.speak(...args);
    const bytes = Buffer.from(await result.arrayBuffer());
    if (!publish) continue;
    checkClip(bytes);
    total += bytes.length;
    if (total>64*1024*1024) throw Error("Narration exceeds 64 MiB.");
    mkdirSync(folder,{recursive:true});
    if (!lstatSync(folder).isDirectory()) throw Error("Expected a local narration directory.");
    writeFileSync(join(folder,row.file),bytes,{flag:"wx"});
  }
  console.log(publish ? "Exported "+batch.length+" clips to narration/." : "Prepared "+pending.length+" private recordings.");
}
