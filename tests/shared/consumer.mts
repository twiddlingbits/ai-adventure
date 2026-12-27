// Compiled in a fresh installation, outside the engine checkout.
import { startPreviewServer, openSpeech, playtestHistory } from "ai-adventure";
import { initialState, type Adventure } from "ai-adventure/classic";
import { start, validScene, submit } from "ai-adventure/thinking";
import { createLocalGame, createThinkingHandler, memoryStore } from "ai-adventure/game-server";
import { createElevenLabsSpeech, createElevenLabsVoiceLibrary, createThinkingCast } from "ai-adventure/game-server";
import { pgliteStore } from "ai-adventure/pglite";
import { postgresStore } from "ai-adventure/postgres";

declare const draft: Adventure;
initialState(draft);
const images = [{ kind: "location", file: "pier.webp" }];
const scene = { location: "Pier", description: "Fog", objective: "Find a boat", image: "pier.webp",
  exits: [], inventory: [], optionalObjectives: [], visibleObjects: [] };
if (validScene(scene, images)) {
  const opening = await start(async input => ({
    reply: input.phase, outcome: "playing", scene, memory: null, handout: null, newlySolved: []
  }), images);
  opening.opening.toUpperCase();
  const session = await submit(opening, { id: "1", text: "look" }, async input => ({
    reply: input.text, outcome: "playing", scene, memory: null, handout: null
  }), images);
  session.history[0].reply.toUpperCase();
}
const send = async (_body: string, _signal: AbortSignal) => new Response();
const local = createLocalGame("folder", { store: await pgliteStore("saves"), send });
const response: Response = await local(new Request("adventure://game/"));
createThinkingHandler({ stories: [], store: memoryStore(), apiKey: "test", reserve: async () => true });
const history = playtestHistory("private", "my-stories");
createThinkingHandler({stories:[], store:memoryStore(), apiKey:"test", reserve:async () => true,
  onPlaytest:history.record, speech:openSpeech("private")});
history.close();
const catalog = createElevenLabsVoiceLibrary({apiKey:"example"});
const search = (page:string) => catalog.search({query:"warm",page});
const casting = createThinkingCast({bindings:{garden:{Guide:"example"}}});
createThinkingHandler({stories:[],store:memoryStore(),apiKey:"test",reserve:async ()=>true,
  speech:{...createElevenLabsSpeech({apiKey:"example",directory:"cache"}),casting}});
const server = await startPreviewServer("folder", { send });
await server.close();
postgresStore("postgres://example.invalid");
