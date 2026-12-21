import { loadModule } from './modules.mjs';
export { loadModule, openingForPlayer } from './modules.mjs';
import { thinkingModel } from "../../scripts/local-model.mjs";
import { gameMaster } from "./master.mjs";

export function verifiedTransport(meter, observe) {
  let uncertain = false;
  return async (body, signal) => {
    if (uncertain) throw Error("Unverified receipt");
    let verified = false;
    const result = await meter.transport(entry => {
      verified = entry.reserved === false;
      if (!verified) uncertain = true;
      observe(entry);
    })(body, signal);
    if (!verified) throw Error("Unverified receipt");
    return result;
  };
}

export function live(name, observe, {story = "bell", observeBatch, exercisePattern = false} = {}) {
  const model = {terra: "gpt-6.1-terra", astra: "gpt-6.3-astra"}[name];
  let module = loadModule(story);
  if (exercisePattern) module += "\n\nPrivate editing exercise: For each change to the Coil line, use a pattern anchored to that line. Capture the line label and reuse it with $1 in the replacement. Keep all claim lines intact.";
  const meter = thinkingModel(process.env, model, "04B");
  return { meter, respond: gameMaster(module, model, verifiedTransport(meter, observe), {observeBatch}) };
}
