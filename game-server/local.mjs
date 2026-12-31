import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { memoryStore } from "./storage/index.ts";
import { localProvider } from "../game-master/local-provider.mjs";
import { turnLease } from "../game-master/tools.mjs";
import { thinkingHandler } from "./handler.mjs";
import { readThinkingFolder } from "../adventure/read-folder.mjs";

const bundledPlayer = fileURLToPath(new URL("../preview/", import.meta.url));
const types = { ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

// Build an exact route table once. No request path is ever opened as a file.
function playerAssets(directory, story, assistant, embedded, voice) {
  const assets = new Map();
  const label = embedded ? "Game Master" : assistant ? (voice ? "Your coding assistant" : "Your coding assistant · no API key") : "OpenAI · paid API";
  const context = "the full module and private notebook";
  const charges = "Starting or restarting a story and making moves use paid requests.";
  const disclosure = embedded ? "Choose your next move." : assistant
    ? `Keep your assistant running. It receives your moves and ${context}. Progress lasts until you stop this preview.`
    : `OpenAI receives your moves and ${context}. ${charges} Progress lasts until you stop this preview.`;
  const html = readFileSync(join(directory, "index.html"), "utf8")
    .replaceAll("__PLAYER_TITLE__", embedded ? "Local game" : "Local preview")
    .replace("__GM__", assistant ? "assistant" : "openai")
    .replace("__GM_LABEL__", label)
    .replace("__DISCLOSURE__", disclosure + (voice
      ? " Listening sends spoken text and acting cues to ElevenLabs. New recordings use credits." : ""));
  assets.set("/index.html", ["text/html; charset=utf-8", html]);
  assets.set("/", assets.get("/index.html"));
  for (const file of JSON.parse(readFileSync(join(directory, "assets.json"), "utf8"))) {
    if (!/^assets\/[\w-]+\.(css|js|svg)$/.test(file)) throw Error("Unexpected player file.");
    assets.set("/" + file, [types[extname(file)], readFileSync(join(directory, file))]);
  }
  if (story.cover) assets.set("/covers/" + story.cover, ["image/webp", story.coverBytes]);
  return assets;
}

const desktop = "adventure://game";

/**
 * Create one private player for an embedded app. No listener or browser cookies.
 * @param {string} projectDir
 * @param {{send: (body:string, signal:AbortSignal)=>Promise<Response>, assistant?:boolean,
 *   store?: import("./storage/index.ts").Store<any>, playerDir?:string,
 *   speech?: import("../session/performance.mjs").Speech}} options
 * @returns {(request: Request) => Promise<Response>}
 */
export function createLocalGame(projectDir, options) {
  return playerHandler(projectDir, options, desktop);
}

// Internal adapter for the desktop protocol and loopback browser preview.
export function playerHandler(projectDir, {send, assistant = true, playerDir = bundledPlayer, store = memoryStore(), onPlaytest = undefined, speech}, origin) {
  if (typeof send !== "function") throw Error("A Game Master transport is required.");
  const story = readThinkingFolder(projectDir);
  const embedded = origin === desktop;
  const assets = playerAssets(playerDir, story, assistant, embedded, !!speech);
  // A desktop profile owns one save per story. Its identity never comes from the renderer.
  const slot = "desktop-thinking-" + story.id;
  const sessions = embedded ? {
    update: (_, change) => store.update(slot, change),
    reserveCall: limit => store.reserveCall(limit),
  } : store;
  const handle = thinkingHandler({
    stories:[story], store:sessions, leaseMs:turnLease(assistant),
    provider:localProvider({send,assistant}, speech, embedded ? undefined : onPlaytest),
  });
  const route = "/api/thinking";
  const cookie = "__Host-thinking";
  const localToken = randomUUID();
  // Browser cookies on loopback are shared across ports.
  const previewCookie = "preview_" + randomUUID();
  const reject = status => Response.json({ error: "invalid" }, { status });

  async function dispatch(request) {
    const url = new URL(request.url);
    const source = request.headers.get("origin");
    if (url.protocol + "//" + url.host !== origin || (source && source !== origin)) return reject(403);
    if (request.method === "GET") {
      const asset = assets.get(url.pathname);
      if (asset) return new Response(asset[1], {headers:{"Content-Type":asset[0]}});
      if (url.pathname !== "/api/thinking") return reject(404);
    } else {
      if (request.method !== "POST" || url.pathname !== route || url.search) return reject(404);
      if ((!embedded && !source) || request.headers.get("content-type")?.split(";")[0] !== "application/json")
        return reject(403);
    }
    const token = embedded ? localToken : request.headers.get("cookie")?.split(/;\s*/)
      .find(c => c.startsWith(previewCookie + "="))?.slice(previewCookie.length + 1);
    const headers = new Headers({origin, "content-type":"application/json"});
    if (request.method === "GET") {
      for (const field of ["range","if-range","if-none-match"]) {
        if (request.headers.has(field)) headers.set(field,request.headers.get(field));
      }
    }
    if (token) headers.set("cookie", cookie + "=" + token);
    const result = await handle(new Request(request, { headers }));
    const key = result.headers.get("set-cookie")?.split(";")[0].split("=")[1];
    result.headers.delete("set-cookie");
    if (!embedded && key && key !== token)
      result.headers.set("Set-Cookie", previewCookie + "=" + key + "; HttpOnly; SameSite=Strict; Path=/api/");
    return result;
  }

  return async request => {
    const response = await dispatch(request).catch(() => Response.json({error:"unknown"}, {status:500}));
    if (response.headers.get("content-type") !== "video/webm")
      response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
    response.headers.set("Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" +
      ((speech || story.narration || story.effects) ? "; media-src 'self' blob:" : ""));
    return response;
  };
}
