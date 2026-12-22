import { fileURLToPath } from "node:url";
import { illustrate } from "./illustrations.mjs";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { validScene } from "../../engine/thinking/session.mjs";

const files = {
  bell: "bell-in-the-fog", post: "the-night-post",
  hollow: "the-hollow-that-answers", bees: "telling-the-bees",
};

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

export function loadModule(story) {
  if (!Object.hasOwn(files, story)) throw Error("Unknown story");
  return readFileSync(new URL("../../adventures/thinking/test/" + files[story] + ".md", import.meta.url), "utf8")
    .replaceAll("\r\n", "\n").trim();
}

// Browser art is opt-in. Paired text comparisons and terminal play keep the Markdown alone.
export function browserStories() {
  const directories = {bees:"telling-the-bees"};
  return pairedStories().map(story => Object.hasOwn(directories,story.id)
    ? illustrate(story,fileURLToPath(new URL("../../adventures/thinking/test/"+directories[story.id]+"/",import.meta.url)))
    : story);
}

export function pairedStories() {
  return [
    ["hollow","Twenty units of oil. One very dark mountain. Bring the sunstone back to the survey hut."],
    ["bees","Tam’s bees have left their hives. Bring them home and tell them the news."],
  ].map(([id,description]) => {
    const module = loadModule(id);
    return {id, description, title:module.split("\n")[0].slice(2), opening:openingForPlayer(module), scene:startingScene(module), module,
      hash:createHash("sha256").update(module).digest("hex")};
  });
}
