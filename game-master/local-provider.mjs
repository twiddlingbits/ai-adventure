import { defaultModel } from "../game-server/providers/openai.ts";
import { gameMaster } from "./game-master.mjs";

// Shared by embedded games, the preview and direct sessions. Only the transport
// sees the serialized provider request. A player supplies ordinary prose.
export function localProvider({send, assistant = false, model = defaultModel}, speech, onPlaytest) {
  if (typeof send !== "function") throw Error("A Game Master transport is required.");
  const name = assistant ? "assistant" : model;
  return {
    name, models: [{id:name, label:name}], speech, onPlaytest, onListen:onPlaytest?.listen,
    respond(story, audit, _model, _fast, playerName, performance) {
      return gameMaster(story.module, model, send, {
        localAssistant:assistant, playerName, images:story.art?.images, performance,
        playtest:onPlaytest ? notes => { audit.notes = notes; } : undefined,
      });
    },
  };
}
