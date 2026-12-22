import { join } from "node:path";
import { illustrate } from "./illustrations.mjs";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { validScene } from "../../engine/thinking/session.mjs";
import { checkEstimates } from "../../engine/shared/listing.ts";
import { coverFor, localFolders, projectRoot, sourceFile } from "../shared/adventure-folder.mjs";

// Only a single clearly delimited opening can be displayed before play.
export function openingForPlayer(module) {
  return sections(module).opening;
}

function sections(module) {
  const source = module.replaceAll("\r\n", "\n").trim();
  const parts = source.split(/^## /m);
  // Ambiguous Markdown headings must never turn directions into public prose.
  if (parts.length !== 3 || !parts[1].startsWith("Opening for the player\n") ||
      !parts[2].startsWith("Private directions\n") ||
      parts.slice(0,2).some(part => /^[ \t]*##/m.test(part)) ||
      /^[ \t]*##(?:[ \t]|$)/m.test(parts[2])) throw Error("Missing or ambiguous public/private boundary");
  const opening = parts[1].slice("Opening for the player".length).trim();
  if (!opening) throw Error("Empty opening");
  return {opening, directions:parts[2]};
}

export function startingScene(module) {
  const source = module.replaceAll("\r\n", "\n").trim();
  if (source.length > 12000 || !/^# \S/.test(source)) throw Error("Expected a title and at most 12,000 characters");
  const { directions } = sections(source);
  const blocks = directions.split(/^### Starting scene[ \t]*$/m);
  const scene = blocks[1]?.match(/^\s*```json\n([\s\S]+?)\n```[ \t]*(?:\n|$)/);
  if (blocks.length !== 2 || !scene || directions.match(/^[ \t]*###[ \t]+Starting scene\b/gmi)?.length !== 1) throw Error("Expected one Starting scene with a JSON block");
  let data;
  try { data = JSON.parse(scene[1]); }
  catch { throw Error("Invalid JSON in Starting scene"); }
  if (!validScene(data)) throw Error("Check Starting scene fields and lengths against the Thinking module guide");
  return data;
}

function listing(directory) {
  const {id,description,difficulty,duration} = JSON.parse(sourceFile(directory,"listing.json"));
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id) ||
      typeof description !== "string" || !description.trim()) throw Error("Expected id and description in "+directory);
  checkEstimates(difficulty,duration);
  return {id,description,difficulty,duration};
}

// Reproducible terminal and evaluation fixtures are independent of the browser menu.
function folderFor(id) {
  const fixtures = {bell:"bell-in-the-fog",post:"the-night-post",bees:"telling-the-bees",
    hollow:"the-hollow-that-answers",dragon:"the-dragons-small-lair"};
  if (!Object.hasOwn(fixtures,id)) throw Error("Unknown story");
  return join(projectRoot,"adventures/thinking",id==="bell" || id==="post" ? "test" : "catalog",fixtures[id]);
}

function readModule(directory) {
  return sourceFile(directory,"module.md").toString("utf8").replaceAll("\r\n","\n").trim();
}

export function loadModule(id) {
  return readModule(folderFor(id));
}

export function readThinkingFolder(directory,withPictures = true) {
  const entry = listing(directory);
  const module = readModule(directory);
  const story = {...entry, ...coverFor(directory,"thinking",entry.id),
    title:module.split("\n")[0].slice(2), opening:openingForPlayer(module), scene:startingScene(module), module,
    hash:createHash("sha256").update(module).digest("hex")};
  const pictures = join(directory,"images");
  return withPictures && existsSync(pictures) ? illustrate(story,pictures) : story;
}

export function browserStories() {
  const stories = localFolders("thinking").map(dir=>readThinkingFolder(dir));
  if (new Set(stories.map(s=>s.id)).size !== stories.length) throw Error("Repeated Thinking story id");
  return stories;
}

export function fixtureStory(id,withPictures = true) {
  return readThinkingFolder(folderFor(id),withPictures);
}

// Comparisons with Classic intentionally use just the text.
export function pairedStories() {
  return ["hollow","bees"].map(id => fixtureStory(id,false));
}
