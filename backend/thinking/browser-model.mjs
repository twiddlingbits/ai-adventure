import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { thinkingModel } from "../shared/local-model.mjs";
import { verifiedTransport } from "../shared/meter.mjs";
import { gameMaster } from "./game-master.mjs";

const terra = "gpt-6.1-terra", astra = "gpt-6.3-astra";
const choices = [
  {id:"astra", label:"Astra", model:astra, effort:"low"},
  {id:"terra-high", label:"Terra High", model:terra, effort:"high"},
  {id:"terra-low", label:"Terra Low", model:terra, effort:"low"},
];

function openMeter(model, trial) {
  const env = parseEnv(readFileSync(new URL("../.env", import.meta.url), "utf8"));
  return thinkingModel(env, model, trial);
}

function responder(meter, story, audit, effort, fast, playerName) {
  const send = verifiedTransport(meter, entry => audit.receipts.push(entry));
  return gameMaster(story.module, meter.model, send, {
    effort, fast, playerName, images:story.art?.images,
    observeBatch: action => audit.batches.push(action),
    proposal: value => audit.proposals.push(value),
  });
}

// Bind the choice to one move, including a possible correction. Both Terra
// settings share a meter and every browser model charges the same allowance.
export function browserModels(defaultId = "astra", open = openMeter) {
  const name = defaultId === "terra" ? "terra-low" : defaultId;
  const initial = choices.find(c => c.id === name);
  if (!initial) throw Error("Unknown browser Game Master");
  const meters = new Map();
  function get(model) {
    if (!meters.has(model)) meters.set(model, open(model, "04C-play"));
    return meters.get(model);
  }
  return {
    name, meter: get(initial.model),
    models: choices.map(({id,label}) => ({id,label})),
    respond(story, audit, id, fast = true, playerName) {
      const {model,effort} = choices.find(c => c.id === id);
      return responder(get(model), story, audit, effort, fast, playerName);
    },
    close() {
      for (const meter of meters.values()) meter.close();
    },
  };
}

export function pairedModel(name, {cacheEval=false, illustratedEval=false, fast=false} = {}) {
  const meter = openMeter({terra,astra}[name], illustratedEval ? "04G" : cacheEval ? "04D" : "04C");
  return {name, meter, respond:(story,audit) => responder(meter, story, audit, "low", fast)};
}
