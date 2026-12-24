import { join } from "node:path";
import { parseEnv } from "node:util";
import { sourceFile } from "../game-server/shared/adventure-folder.mjs";
import { createSpeech } from "../game-server/providers/elevenlabs.mjs";
import { readThinkingFolder } from "../game-server/thinking/folder.mjs";
import { preparedReading } from "../game-server/thinking/voice.mjs";
import { privateDirectory } from "./assistant.mjs";

function key(dir) {
  if (process.env.ELEVENLABS_API_KEY?.trim()) return process.env.ELEVENLABS_API_KEY.trim();
  try { return parseEnv(sourceFile(dir,".env").toString("utf8")).ELEVENLABS_API_KEY?.trim(); }
  catch { return undefined; }
}

// The multi-story development menu shares a cache across projects. Select
// the same private workspace when preparing recordings from a source checkout.
const cache = dir => join(privateDirectory(process.env.AI_ADVENTURE_VOICE_HOME || dir),"speech");

// One provider per host, shared across all sessions and revisions.
export function openSpeech(dir) {
  const apiKey = key(dir);
  if (!apiKey) throw Error("Set ELEVENLABS_API_KEY in the server environment or the adventure's private .env to enable speech.");
  console.error("Speech enabled. ElevenLabs receives spoken text and acting cues. Limit 10,000 input characters and 100 requests per run.");
  return createSpeech({apiKey,directory:cache(dir)});
}

export async function prepareVoice(dir,{image,generate}, speech) {
  const story = readThinkingFolder(dir);
  if (!story.art) throw Error("Choose a Thinking adventure with pictures.");
  if (image !== undefined && !story.art.assets.has(image)) throw Error("Choose a filename from images.json.");
  const files = image ? [image] : [...story.art.assets.keys()];
  const provider = speech ?? (generate ? openSpeech(dir) :
    createSpeech({directory:cache(dir),apiKey:undefined}));
  const pending = files.map(file=>preparedReading(story,file)).filter(args=>!provider.has(...args));
  const characters = pending.reduce((n,[,parts])=>n+parts[0].text.length,0);
  console.log(files.length-pending.length+" ready, "+pending.length+" new picture readings ("+characters+" input characters).");
  if (!pending.length) return;
  if (!generate) return console.log("Add --generate to send these public captions to ElevenLabs for paid speech.");
  if (characters>10000 || pending.length>100)
    throw Error("This batch exceeds the preview limit. Select an individual picture with --image file.webp.");
  for (const args of pending) {
    const result = await provider.speak(...args);
    await result.arrayBuffer();
  }
  console.log("Prepared "+pending.length+" private recordings.");
}
