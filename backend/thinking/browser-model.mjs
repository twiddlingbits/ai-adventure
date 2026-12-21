import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { thinkingModel } from "../shared/local-model.mjs";
import { verifiedTransport } from "../shared/meter.mjs";
import { gameMaster } from "./game-master.mjs";

export function pairedModel(name, {browser=false, cacheEval=false} = {}) {
  const model = {terra:"gpt-6.1-terra", astra:"gpt-6.3-astra"}[name];
  const env = parseEnv(readFileSync(new URL("../.env", import.meta.url), "utf8"));
  const meter = thinkingModel(env, model, browser ? "04C-play" : cacheEval ? "04D" : "04C");
  return {
    name, meter,
    respond(story, audit) {
      const send = verifiedTransport(meter, entry => audit.receipts.push(entry));
      return gameMaster(story.module, model, send, {
        observeBatch: action => audit.batches.push(action),
        proposal: value => audit.proposals.push(value),
      });
    },
  };
}
