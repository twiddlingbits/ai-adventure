import { join } from "node:path";
import { illustrate } from "./illustrations.mjs";
import { withCast } from "./cast.mjs";
import { withNarration } from "./narration.mjs";
import { withEffects } from "./effects.mjs";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { checkEstimates } from "../../engine/shared/listing.ts";
import { coverFor, sourceFile } from "../shared/adventure-folder.mjs";

// The complete module is a private briefing. Its organization is up to the author.
export function validateModule(text) {
  const module = text.replaceAll("\r\n","\n").trim();
  if (!module || module.length > 12000) throw Error("Provide a nonempty module of at most 12,000 characters");
  return module;
}

function listing(directory) {
  const {id,title,description,difficulty,duration} = JSON.parse(sourceFile(directory,"listing.json"));
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id) ||
      typeof title !== "string" || !title.trim() || /[\r\n]/.test(title) ||
      typeof description !== "string" || !description.trim()) throw Error("Expected id, title and description in "+directory);
  checkEstimates(difficulty,duration);
  return {id,title,description,difficulty,duration};
}

export function readModule(directory) {
  return validateModule(sourceFile(directory,"module.md").toString("utf8"));
}

export function readThinkingFolder(directory,withPictures = true,{preparingNarration=false} = {}) {
  const entry = listing(directory);
  const module = readModule(directory);
  const story = {...entry, ...coverFor(directory,"thinking",entry.id),
    module, hash:createHash("sha256").update("thinking-gm-start\0").update(module).digest("hex")};
  const pictures = join(directory,"images");
  if (!withPictures) return story;
  const illustrated = existsSync(pictures) ? illustrate(story,pictures) : story;
  const cast = withCast(illustrated,directory);
  return withEffects(withNarration(cast,directory,preparingNarration),directory);
}
