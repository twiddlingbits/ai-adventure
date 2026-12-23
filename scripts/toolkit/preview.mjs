import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readClassicFolder } from "../../backend/classic/adventure-folder.mjs";
import { callable } from "../../backend/classic/ai/callable.ts";
import { gameHandler } from "../../backend/classic/game-api.ts";
import { memoryStore } from "../../backend/classic/storage/index.ts";
import { defaultModel } from "../../backend/shared/openai.ts";
import { gameMaster } from "../../backend/thinking/game-master.mjs";
import { browserActions, fingerprint, valid } from "../../backend/thinking/session-actions.mjs";
import { readThinkingFolder } from "../../backend/thinking/folder.mjs";

const bundledPlayer = fileURLToPath(new URL("../../player/", import.meta.url));
const types = { ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

// Build an exact route table once. No request path is ever opened as a file.
function playerAssets(directory, story, assistant) {
  const assets = new Map();
  const label = assistant ? "Your coding assistant · no API key" : "OpenAI · paid API";
  const context = story.adventure ? "scene details" : "the full module and private notebook";
  const disclosure = assistant
    ? `Keep your assistant running. It receives your moves, nickname and ${context}.`
    : `OpenAI receives your moves, nickname and ${context}. Each move can use multiple paid requests.`;
  for (const page of ["index.html", "classic.html"]) {
    if (page === "classic.html" && !story.adventure) continue;
    const html = readFileSync(join(directory, page), "utf8")
      .replace("__GM__", assistant ? "assistant" : "openai")
      .replace("__GM_LABEL__", label)
      .replace("__DISCLOSURE__", disclosure);
    assets.set("/" + page, ["text/html; charset=utf-8", html]);
  }
  assets.set("/", assets.get("/index.html"));
  for (const file of JSON.parse(readFileSync(join(directory, "assets.json"), "utf8"))) {
    if (!/^assets\/[\w-]+\.(css|js|svg)$/.test(file)) throw Error("Unexpected player file.");
    assets.set("/" + file, [types[extname(file)], readFileSync(join(directory, file))]);
  }
  if (story.cover) assets.set("/covers/" + story.cover, ["image/webp", story.coverBytes]);
  return assets;
}

// Keep the same command checks, notebook rules, public view and illustration
// permissions as the Thinking website, without creating a database or logs.
function thinkingPreview(story, send, assistant) {
  const sessions = new Map();
  const name = assistant ? "assistant" : defaultModel;
  const models = [{ id: name, label: name }];
  const actions = browserActions([story], {
    name, models,
    respond(story, _audit, _model, _fast, playerName) {
      return gameMaster(story.module, defaultModel, send, {
        localAssistant: assistant, playerName, images: story.art?.images,
      });
    },
  });
  const view = session => actions.view(session.revision, session.game);
  return {
    open(token) {
      if (!sessions.has(token)) {
        token = randomUUID();
        sessions.set(token, { revision: randomUUID(), game: null, receipts: new Map() });
      }
      return { token, data: view(sessions.get(token)) };
    },
    picture(token, id, file) {
      return actions.picture(sessions.get(token)?.game, id, file);
    },
    async act(token, payload) {
      const session = sessions.get(token);
      if (!session) return { error: "expired" };
      if (!valid(payload, models)) return { error: "invalid" };
      const hash = fingerprint(payload);
      const prior = session.receipts.get(payload.id);
      if (prior) return prior === hash ? view(session) : { error: "invalid" };
      if (payload.revision !== session.revision) return { error: "stale" };
      if (session.busy) return { error: "busy" };
      const command = actions.prepare(session.game, payload);
      if (command.error) return command;
      session.busy = true;
      try {
        const state = await actions.play(payload, command);
        session.game = { id: story.id, hash: story.hash, playerName: command.playerName, state };
        session.revision = randomUUID();
        session.receipts.set(payload.id, hash);
        return view(session);
      } catch {
        return { error: "failed" };
      } finally {
        session.busy = false;
      }
    },
  };
}

function classicPreview(story, origin, send, assistant) {
  return gameHandler({
    origin, adventures: [story.adventure], store: memoryStore(), mode: "live",
    provider: assistant ? undefined : "openai", localAssistant: assistant,
    maxCalls: assistant ? Number.MAX_SAFE_INTEGER : 100,
    guestCallLimit: assistant ? Number.MAX_SAFE_INTEGER : 100,
    master: (reserve, history) => callable({
      direct: send, model: defaultModel, localAssistant: assistant, reserve, history,
    }),
  });
}

export async function startPreview(projectDir, { send, port = 0, assistant = true, playerDir = bundledPlayer }) {
  if (typeof send !== "function") throw Error("A Game Master transport is required.");
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error("Invalid preview port.");
  const classic = ["adventure.json", "starter.json"].some(file => existsSync(join(projectDir, file)));
  if (classic === existsSync(join(projectDir, "module.md")))
    throw Error("Choose a folder with either adventure.json or module.md.");
  const story = classic ? readClassicFolder(projectDir) : readThinkingFolder(projectDir);
  const assets = playerAssets(playerDir, story, assistant);
  const thinking = !classic && thinkingPreview(story, send, assistant);
  const menu = classic && { stories: [], game: null, classicCovers: { [story.adventure.id]: story.cover } };
  // Loopback browser cookies would otherwise be shared with other local previews.
  const cookie = "preview_" + randomUUID();
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const reply = (status, data) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
    const reject = status => reply(status, { error: "invalid" });
    const remember = token => res.setHeader("Set-Cookie", cookie + "=" + token + "; HttpOnly; SameSite=Strict; Path=/api/");
    try {
      if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== url)) return reject(403);
      const path = req.url.split("?")[0];
      const token = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(cookie + "="))?.slice(cookie.length + 1);
      if (req.method === "GET") {
        if (assets.has(path)) {
          const [type, content] = assets.get(path);
          return res.writeHead(200, { "Content-Type": type }).end(content);
        }
        if (path !== "/api/thinking") return reject(404);
        if (req.url.includes("?")) {
          const query = new URL(req.url, url).searchParams;
          const image = thinking && thinking.picture(token, query.get("story"), query.get("file"));
          if (!image) return reject(404);
          return res.writeHead(200, { "Content-Type": "image/webp" }).end(image);
        }
        if (classic) return reply(200, menu);
        const visit = thinking.open(token);
        if (visit.token !== token) remember(visit.token);
        return reply(200, visit.data);
      }
      if (req.method !== "POST" || req.url !== (classic ? "/api/classic" : "/api/thinking")) return reject(404);
      if (req.headers.origin !== url || req.headers["content-type"]?.split(";")[0] !== "application/json")
        return reject(403);
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (classic ? 4096 : 8192)) return reject(413);
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (classic) {
        const headers = { origin: url, "content-type": "application/json" };
        if (token) headers.cookie = "adventure_guest_live=" + token;
        const result = await game(new Request(url + path, { method: "POST", headers, body }));
        const key = result.headers.get("set-cookie")?.match(/^adventure_guest_live=([a-f0-9-]+);/)?.[1];
        if (key && key !== token) remember(key);
        return reply(result.status, await result.json());
      }
      let payload;
      try { payload = JSON.parse(body); }
      catch { return reject(400); }
      const result = await thinking.act(token, payload);
      return reply(result.error ? 409 : 200, result);
    } catch {
      if (!res.headersSent) reply(500, { error: "unknown" });
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  const host = "127.0.0.1:" + server.address().port;
  const url = "http://" + host;
  const game = classic && classicPreview(story, url, send, assistant);
  return {
    url,
    close: () => new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    }),
  };
}
