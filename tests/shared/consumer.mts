// Compiled in a fresh installation, outside the engine checkout.
import { readThinkingFolder, startPreviewServer, openSpeech, playtestHistory } from "ai-adventure-kit";
import { createSession, aboutEngine, start, validScene, submit, type GameSession, type PlayerView, type Result, type ReplyPart } from "ai-adventure-kit/engine";
import { formatReply, formatPart } from "ai-adventure-kit/helpers";
import type { Session, NotebookOutcome, Outcome } from "ai-adventure-kit/engine";
import { createLocalGame, createThinkingHandler, memoryStore } from "ai-adventure-kit/game-server";
import { createElevenLabsSpeech, createElevenLabsVoiceLibrary, createThinkingCast } from "ai-adventure-kit/game-server";
import { pgliteStore } from "ai-adventure-kit/pglite";
import { postgresStore } from "ai-adventure-kit/postgres";

const images = [{ kind: "location", file: "pier.webp" }];
const scene = { location: "Pier", description: "Fog", objective: "Find a boat", image: "pier.webp",
  exits: [], inventory: [], optionalObjectives: [], visibleObjects: [] };
if (validScene(scene, images)) {
  const opening: Session = await start(async input => ({
    reply: input.phase, outcome: "playing", scene, memory: null, handout: null, newlySolved: []
  }), images);
  opening.opening.toUpperCase();
  const session = await submit(opening, { id: "1", text: "look" }, async input => ({
    reply: input.text, outcome: "playing", scene, memory: null, handout: null
  }), images);
  session.history[0].reply.toUpperCase();
}
const send = async (_body: string, _signal: AbortSignal) => new Response();
const game: GameSession = createSession(readThinkingFolder("draft"), {provider:{send}});
const engineType: "thinking" = aboutEngine().type;
const view: PlayerView = game.getPlayerView();
if (view.screen === "title") await game.start();
const reply: Result = await game.execute("open the door");
const parts: ReplyPart[] = reply.parts;
const outcome: Outcome | undefined = reply.outcome;
const playing: NotebookOutcome = "playing";
const words: string = formatReply(parts);
const lines: string[] = parts.map(formatPart);
// @ts-expect-error Classic actions cannot be submitted to a Thinking session.
await game.execute({ verb: "look" });
// @ts-expect-error Only the engine entry point exports the session.
type MisplacedSession = import("ai-adventure-kit/game-server").GameSession;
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
