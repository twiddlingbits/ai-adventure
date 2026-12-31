// Compiled in a fresh installation, outside the engine checkout.
import { createSession, aboutEngine, readThinkingFolder, formatReply, startPreviewServer, openSpeech, playtestHistory } from "ai-adventure-kit";
import { start, validScene, submit } from "ai-adventure-kit/thinking";
import { createLocalGame, createThinkingHandler, memoryStore } from "ai-adventure-kit/game-server";
import { createElevenLabsSpeech, createElevenLabsVoiceLibrary, createThinkingCast } from "ai-adventure-kit/game-server";
import { pgliteStore } from "ai-adventure-kit/pglite";
import { postgresStore } from "ai-adventure-kit/postgres";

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
const game = createSession(readThinkingFolder("draft"), {provider:{send}});
const engineType: "thinking" = aboutEngine().type;
const view = game.getPlayerView();
if (view.screen === "title") await game.start();
const reply = await game.execute("open the door");
const words: string = formatReply(reply.parts);
// @ts-expect-error The helper derives the text. The engine only provides parts.
reply.text;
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
