import { readFileSync } from "node:fs";
import { thinkingModel } from "../../scripts/local-model.mjs";
import { gameMaster } from "./master.mjs";

export function loadModule(story) {
  const names = {bell:"bell-in-the-fog", post:"the-night-post"};
  if (!Object.hasOwn(names, story)) throw Error("Unknown story");
  const module = readFileSync(new URL("../../adventures/test/thinking/" + names[story] + ".md", import.meta.url), "utf8").trim();
  openingForPlayer(module);
  return module;
}

export const moduleText = loadModule("bell");

// Only a single clearly delimited opening can be displayed before play.
export function openingForPlayer(module) {
  const parts = module.replaceAll("\r\n", "\n").split(/^## /m);
  if (parts.length !== 3 || !parts[1].startsWith("Opening for the player\n") ||
      !parts[2].startsWith("Private directions\n")) throw Error("Missing public/private boundary");
  return parts[1].slice("Opening for the player".length).trim();
}

export function verifiedTransport(meter, observe) {
  return async (body, signal) => {
    let verified = false;
    const result = await meter.transport(entry => {
      verified = entry.reserved === false;
      observe(entry);
    })(body, signal);
    if (!verified) throw Error("Unverified receipt");
    return result;
  };
}

export function live(name, observe, mode, {story = "bell", observeBatch, exercisePattern = false} = {}) {
  const model = {terra: "gpt-6.1-terra", astra: "gpt-6.3-astra"}[name];
  let module = loadModule(story);
  if (exercisePattern) module += "\n\nPrivate editing exercise: For each change to the Coil line, use a pattern anchored to that line. Capture the line label and reuse it with $1 in the replacement. Keep all claim lines intact.";
  const trial = story === "post" || mode === "patch" ? "04B" : "04A";
  const meter = thinkingModel(process.env, model, trial);
  return { meter, respond: gameMaster(module, model, verifiedTransport(meter, observe), mode, observeBatch) };
}
