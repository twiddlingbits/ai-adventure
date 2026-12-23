// Compiled in a fresh installation, outside the engine checkout.
import { startPreviewServer } from "@twiddlingbits/ai-adventure";
import { initialState, type Adventure } from "@twiddlingbits/ai-adventure/classic";
import { fresh, validScene, submit } from "@twiddlingbits/ai-adventure/thinking";
import { createLocalGame, createThinkingHandler, memoryStore } from "@twiddlingbits/ai-adventure/game-server";
import { pgliteStore } from "@twiddlingbits/ai-adventure/pglite";
import { postgresStore } from "@twiddlingbits/ai-adventure/postgres";

declare const draft: Adventure;
initialState(draft);
const images = [{ kind: "location", file: "pier.webp" }];
const scene = { location: "Pier", description: "Fog", objective: "Find a boat", image: "pier.webp",
  exits: [], inventory: [], optionalObjectives: [], visibleObjects: [] };
if (validScene(scene, images)) {
  const session = await submit(fresh(scene, images), { id: "1", text: "look" }, async input => ({
    reply: input.text, outcome: "playing", scene, memory: null, handout: null
  }), images);
  session.history[0].reply.toUpperCase();
}
const send = async (_body: string, _signal: AbortSignal) => new Response();
const local = createLocalGame("folder", { store: await pgliteStore("saves"), send });
const response: Response = await local(new Request("adventure://game/"));
createThinkingHandler({ stories: [], store: memoryStore(), apiKey: "test", reserve: async () => true });
const server = await startPreviewServer("folder", { send });
await server.close();
postgresStore("postgres://example.invalid");
