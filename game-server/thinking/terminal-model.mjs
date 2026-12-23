import { verifiedTransport } from "../providers/meter.mjs";
import { thinkingModel } from "../providers/local-model.mjs";
import { gameMaster } from "./game-master.mjs";

export function terminalModel(name, module, observe, observeBatch) {
  const model = {terra: "gpt-6.1-terra", astra: "gpt-6.3-astra"}[name];
  const meter = thinkingModel(process.env, model, "04B");
  return { meter, respond: gameMaster(module, model, verifiedTransport(meter, observe), {observeBatch}) };
}
