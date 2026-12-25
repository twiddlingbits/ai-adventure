import { createServer } from "vite";
import { Readable } from "node:stream";
import { localLiveStories, rehearsal, rehearsalStories } from "./local-stories.mjs";
import { readClassicFolder } from "../../game-server/classic/adventure-folder.mjs";
import { gameHandler } from "../../game-server/classic/game-api.ts";
import { localDatabase } from "./local-database.mjs";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { callable } from "../../game-server/classic/ai/callable.ts";

function health(request) {
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  return new Response(request.method === "HEAD" ? null : JSON.stringify({ status: "ok" }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// The default is always offline, even in a shell with a gateway credential.
const gemini = process.argv.includes("--gemini");
const openai = ["--openai", "--tools", "--live"].some(flag => process.argv.includes(flag));
const combined = process.argv.includes("--both");
if (combined && !openai) throw Error("The shared menu requires live local play.");
if (gemini && openai) throw Error("Select one live provider.");
const direct = openai || gemini;
async function prepareMenu() {
  const {buildMenu} = await import("../shared/build-adventure.mjs");
  const {readThinkingFolder} = await import("../../game-server/thinking/story-modules.mjs");
  const folders = buildMenu();
  return {thinking:folders.thinking.map(dir=>readThinkingFolder(dir)), classic:folders.classic.map(readClassicFolder)};
}
const menu = combined ? await prepareMenu() : null;
const catalog = direct ? localLiveStories(menu?.classic) : {adventures:rehearsalStories};
// The combined menu already serves both engines' covers on this route.
const covers = new Map();
if (direct && !menu) for (const {cover,coverBytes} of Object.values(catalog.listings)) {
  if (cover) covers.set("/covers/" + cover, coverBytes);
}
const { recordedMaster } = direct ? {} : await import("./replay.mjs");
// Read a server-only file explicitly. Never put the key in Vite's environment.
const env = direct ? parseEnv(readFileSync(new URL("../../game-server/.env", import.meta.url), "utf8")) : {};
const model = gemini ? "gemini-3.8-flash" : undefined;
const limitFlag = process.argv.find(arg => arg.startsWith("--openai-limit="));
const openAILimit = limitFlag ? Number(limitFlag.slice("--openai-limit=".length)) : undefined;
const meter = direct ? (await import("../../game-server/providers/local-model.mjs")).localModel({ ...env, OPENAI_MODEL: process.env.OPENAI_MODEL ?? env.OPENAI_MODEL }, model, ".local-saves", openAILimit) : undefined;
if (!direct) console.log("Offline developer rehearsal. Recorded case only. Wording not checked.");
if (meter)
  console.log("Private " + meter.name + " play. Local $" + meter.limit + " ledger, USD used:", meter.total());
const port = Number(process.env.ADVENTURE_PORT ?? (combined ? 5203 : openai ? 5176 : direct ? 5175 : 5173));
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid local port.");
const { store, close } = await localDatabase(
  openai ? ".local-saves/openai" : direct ? ".local-saves/tools" : ".local-saves/rehearsal",
);
const server = await createServer({
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
  },
  plugins: [
    ...(menu ? [(await import("../shared/adventure-menu.mjs")).adventureMenu(menu)] : []),
    {
      name: "local-game",
      configureServer(vite) {
        vite.middlewares.use(async (req, res, next) => {
          if (req.url !== "/api/classic" && req.url !== "/api/health" && !covers.has(req.url)) return next();
          try {
            const origin = "http://127.0.0.1:" + req.socket.localPort;
            if (req.headers.host !== new URL(origin).host) {
              res.writeHead(403).end();
              return;
            }
            if (covers.has(req.url)) {
              if (req.method !== "GET") return res.writeHead(405).end();
              return res.writeHead(200, {"Content-Type":"image/webp","X-Content-Type-Options":"nosniff"}).end(covers.get(req.url));
            }
            const request = new Request(origin + req.url, {
              method: req.method,
              headers: req.headers,
              ...(["GET", "HEAD"].includes(req.method) ? {} : { body: Readable.toWeb(req), duplex: "half" }),
            });
            const handler = gameHandler({
              ...catalog,
              origin,
              store,
              mode: meter ? "live" : "local",
              provider: openai ? "openai" : meter ? "vertex" : undefined,
              cookieSuffix: openai ? "_openai" : meter ? "_tools" : undefined,
              // Loopback play already has a persistent dollar meter and server cap.
              guestCallLimit: meter ? 400 : undefined,
              maxCalls: meter ? 400 : 0,
              master: (reserve, history, diagnose) =>
                meter
                  ? callable({
                      model: meter.model,
                      diagnose,
                      direct: meter.transport(({ elapsedMs, status, tier, timedOut }) => {
                        if (timedOut || elapsedMs >= 7000)
                          console.info(JSON.stringify({ phase: meter.name, elapsedMs, status, tier, timedOut }));
                      }),
                      reserve,
                      history,
                      retryInterpretation: true,
                    })
                  : rehearsal.master(recordedMaster, history),
            });
            const result = req.url === "/api/classic" ? await handler(request) : health(request);
            let body = Buffer.from(await result.arrayBuffer());
            if (!meter && req.url === "/api/classic" && result.ok) {
              const data = JSON.parse(body.toString());
              if (Array.isArray(data.transcript)) {
                data.rehearsalNext = rehearsal.next(data.transcript);
                body = Buffer.from(JSON.stringify(data));
              }
            }
            res.writeHead(result.status, Object.fromEntries(result.headers));
            res.end(body);
          } catch (error) {
            next(error);
          }
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await server.close();
    await close();
    meter?.close();
  });
}
