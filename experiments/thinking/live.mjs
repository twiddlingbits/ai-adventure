import { readFileSync } from "node:fs";
import { thinkingModel } from "../../scripts/local-model.mjs";
import { gameMaster } from "./master.mjs";

export const moduleText = readFileSync(new URL("../../adventures/test/thinking/bell-in-the-fog.md", import.meta.url), "utf8").trim();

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

export function live(name, observe, mode) {
  const model = {terra: "gpt-6.1-terra", astra: "gpt-6.3-astra"}[name];
  const meter = thinkingModel(process.env, model);
  return { meter, respond: gameMaster(moduleText, model, verifiedTransport(meter, observe), mode) };
}
