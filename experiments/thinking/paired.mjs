import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { thinkingModel } from "../../scripts/local-model.mjs";
import { verifiedTransport } from "./live.mjs";
import { gameMaster } from "./master.mjs";

export function pairedModel(name, {browser=false} = {}) {
  const model = {terra:"gpt-6.1-terra", astra:"gpt-6.3-astra"}[name];
  const env = parseEnv(readFileSync(new URL("../../backend/.env", import.meta.url), "utf8"));
  const meter = thinkingModel(env, model, browser ? "04C-play" : "04C");
  return {
    name, meter, organize:"example",
    respond(story, audit) {
      const send = verifiedTransport(meter, entry => audit.receipts.push(entry));
      return gameMaster(story.module, model, send, {
        observeBatch: action => audit.batches.push(action),
        proposal: value => audit.proposals.push(value),
      });
    },
  };
}
