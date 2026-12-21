import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const files = {
  bell: "bell-in-the-fog", post: "the-night-post",
  hollow: "the-hollow-that-answers", bees: "telling-the-bees",
};

// Only a single clearly delimited opening can be displayed before play.
export function openingForPlayer(module) {
  const parts = module.replaceAll("\r\n", "\n").split(/^## /m);
  if (parts.length !== 3 || !parts[1].startsWith("Opening for the player\n") ||
      !parts[2].startsWith("Private directions\n")) throw Error("Missing public/private boundary");
  return parts[1].slice("Opening for the player".length).trim();
}

export function loadModule(story) {
  if (!Object.hasOwn(files, story)) throw Error("Unknown story");
  const module = readFileSync(new URL("../../adventures/test/thinking/" + files[story] + ".md", import.meta.url), "utf8")
    .replaceAll("\r\n", "\n").trim();
  openingForPlayer(module);
  return module;
}

export function pairedStories() {
  return [
    ["hollow","Twenty units of oil. One very dark mountain. Bring the sunstone back to the survey hut."],
    ["bees","Tam’s bees have left their hives. Bring them home and tell them the news."],
  ].map(([id,description]) => {
    const module = loadModule(id);
    return {id, description, title:module.split("\n")[0].slice(2), opening:openingForPlayer(module), module,
      hash:createHash("sha256").update(module).digest("hex")};
  });
}
