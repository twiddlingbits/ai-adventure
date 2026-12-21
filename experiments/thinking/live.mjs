import { loadModule } from './modules.mjs';
export { loadModule, openingForPlayer } from './modules.mjs';
import { thinkingModel } from "../../scripts/local-model.mjs";
import { gameMaster } from "./master.mjs";

export const moduleText = loadModule('bell');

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
