import { createServer } from "vite";
import { Readable } from "node:stream";
import { privateStories } from "../backend/private-stories.ts";
import { gameHandler } from "../backend/game.ts";
import { localDatabase } from "./local-database.mjs";
import { scriptedGM } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { callable } from "../backend/ai/callable.ts";
import starter from "../authoring/templates/starter.json" with { type: "json" };
import health from "../backend/functions/api/health.ts";

// The default is always offline, even in a shell with a gateway credential.
const direct = process.argv.includes("--tools");
const live = process.argv.includes("--live");
if (live && direct) throw Error("Choose a single provider.");
// Read a server-only file explicitly. Never put the key in Vite's environment.
const meter = direct
  ? (await import("./vertex.mjs")).vertex(
      parseEnv(readFileSync(new URL("../backend/.env", import.meta.url), "utf8")),
    )
  : undefined;
const gateway = process.env.TURNZERO_CLOUD_GATEWAY_URL;
const token = process.env.TURNZERO_CLOUD_APP_TOKEN;
if (live && (gateway !== "https://turnzero.ai" || process.env.APP_ENVIRONMENT !== "local" || !token)) {
  throw new Error("Live play requires a provisioned local Turn Zero environment.");
}
if (live) console.log("Local play only. Gemini calls use the account allowance.");
if (meter)
  console.log("Private Vertex AI play, Priority requested. Local $5 ledger, USD used:", meter.total());
const port = Number(process.env.ADVENTURE_PORT ?? (direct ? 5175 : live ? 5174 : 5173));
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid local port.");
const { store, close } = await localDatabase(
  direct ? ".local-saves/tools" : live ? ".local-saves/live" : ".local-saves/offline",
);
const server = await createServer({
  define: { "import.meta.env.VITE_DIRECT_VERTEX": JSON.stringify(direct) },
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    fs: { allow: ["web", "node_modules"] },
  },
  plugins: [
    {
      name: "local-game",
      configureServer(vite) {
        vite.middlewares.use(async (req, res, next) => {
          if (req.url !== "/api/game" && req.url !== "/api/health") return next();
          try {
            const origin = "http://127.0.0.1:" + req.socket.localPort;
            if (req.headers.host !== new URL(origin).host) {
              res.writeHead(403).end();
              return;
            }
            const request = new Request(origin + req.url, {
              method: req.method,
              headers: req.headers,
              ...(["GET", "HEAD"].includes(req.method) ? {} : { body: Readable.toWeb(req), duplex: "half" }),
            });
            const handler = gameHandler({
              adventures: meter ? [...privateStories, starter] : privateStories,
              origin,
              store,
              mode: live || meter ? "live" : "local",
              cookieSuffix: meter ? "_tools" : undefined,
              maxCalls: meter ? 400 : 80,
              master: (reserve, history) =>
                meter
                  ? callable({
                      direct: meter.transport(({ elapsedMs, status, tier, timedOut }) => {
                        if (timedOut || elapsedMs >= 7000)
                          console.info(JSON.stringify({ phase: "vertex", elapsedMs, status, tier, timedOut }));
                      }),
                      reserve,
                      history,
                      retryInterpretation: true,
                    })
                  : live
                    ? gemini({ gateway, token, reserve, history, retryInterpretation: true })
                    : scriptedGM,
            });
            const result = req.url === "/api/game" ? await handler(request) : await health.fetch(request);
            res.writeHead(result.status, Object.fromEntries(result.headers));
            res.end(Buffer.from(await result.arrayBuffer()));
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
