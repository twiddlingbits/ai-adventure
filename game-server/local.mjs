import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readClassicFolder } from "./classic/adventure-folder.mjs";
import { callable } from "./classic/ai/callable.ts";
import { gameHandler } from "./classic/game-api.ts";
import { memoryStore } from "./storage/index.ts";
import { defaultModel } from "./providers/openai.ts";
import { gameMaster } from "./thinking/game-master.mjs";
import { turnLease } from "./thinking/tools.mjs";
import { thinkingHandler } from "./thinking/hosted.mjs";
import { readThinkingFolder } from "./thinking/folder.mjs";

const bundledPlayer = fileURLToPath(new URL("../preview/", import.meta.url));
const types = { ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

// Build an exact route table once. No request path is ever opened as a file.
function playerAssets(directory, story, assistant, embedded, voice) {
  const assets = new Map();
  const label = embedded ? "Game Master" : assistant ? (voice ? "Your coding assistant" : "Your coding assistant · no API key") : "OpenAI · paid API";
  const context = story.adventure ? "scene details" : "the full module and private notebook";
  const charges = story.adventure ? "Each move can use multiple paid requests."
    : "Starting or restarting a story and making moves use paid requests.";
  const disclosure = embedded ? "Choose your next move." : assistant
    ? `Keep your assistant running. It receives your moves and ${context}. Progress lasts until you stop this preview.`
    : `OpenAI receives your moves and ${context}. ${charges} Progress lasts until you stop this preview.`;
  for (const page of ["index.html", "classic.html"]) {
    if (page === "classic.html" && !story.adventure) continue;
    const html = readFileSync(join(directory, page), "utf8")
      .replace("<html ", `<html data-engine="${story.adventure ? "classic" : "thinking"}" `)
      .replaceAll("__PLAYER_TITLE__", embedded ? "Local game" : "Local preview")
      .replace("__GM__", assistant ? "assistant" : "openai")
      .replace("__GM_LABEL__", label)
      .replace("__DISCLOSURE__", disclosure + (voice
        ? " Listening sends spoken text and acting cues to ElevenLabs. New recordings use credits." : ""));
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

function classicPreview(story, origin, send, assistant, store) {
  // The desktop host supplies its own transport and spending policy.
  const limit = assistant || origin === desktop ? Number.MAX_SAFE_INTEGER : 100;
  return gameHandler({
    origin, adventures: [story.adventure], listings: { [story.adventure.id]: story }, store, mode: "live",
    provider: assistant ? undefined : "openai", localAssistant: assistant,
    maxCalls: limit,
    guestCallLimit: limit,
    master: (reserve, history) => callable({
      direct: send, model: defaultModel, localAssistant: assistant, reserve, history,
    }),
  });
}


function thinkingPreview(story, send, assistant, store, onPlaytest, speech) {
  const name = assistant ? "assistant" : defaultModel;
  return thinkingHandler({
    stories: [story], store,
    leaseMs: turnLease(assistant),
    provider: {
      name, models: [{ id: name, label: name }],
      onPlaytest, onListen:onPlaytest?.listen,speech,
      respond(story, audit, _model, _fast, playerName, performance) {
        return gameMaster(story.module, defaultModel, send, {
          localAssistant: assistant, playerName, images: story.art?.images, performance,
          playtest: onPlaytest ? notes => { audit.notes = notes; } : undefined,
        });
      },
    },
  });
}

const desktop = "adventure://game";

/**
 * Create one private player for an embedded app. No listener or browser cookies.
 * @param {string} projectDir
 * @param {{send: (body:string, signal:AbortSignal)=>Promise<Response>, assistant?:boolean,
 *   store?: import("./storage/index.ts").Store<any>, playerDir?:string,
 *   speech?: import("./thinking/voice.mjs").Speech}} options
 * @returns {(request: Request) => Promise<Response>}
 */
export function createLocalGame(projectDir, options) {
  return playerHandler(projectDir, options, desktop);
}

// Internal adapter for the desktop protocol and loopback browser preview.
export function playerHandler(projectDir, {send, assistant = true, playerDir = bundledPlayer, store = memoryStore(), onPlaytest = undefined, speech}, origin) {
  if (typeof send !== "function") throw Error("A Game Master transport is required.");
  const classic = ["adventure.json", "starter.json"].some(file => existsSync(join(projectDir, file)));
  if (classic === existsSync(join(projectDir, "module.md")))
    throw Error("Choose a folder with either adventure.json or module.md.");
  const story = classic ? readClassicFolder(projectDir) : readThinkingFolder(projectDir);
  const embedded = origin === desktop;
  const assets = playerAssets(playerDir, story, assistant, embedded, !classic && !!speech);
  // A desktop profile owns one save per story. Its identity never comes from the renderer.
  const slot = "desktop-" + (classic ? "classic-" + story.adventure.id : "thinking-" + story.id);
  const sessions = embedded ? {
    update: (_, change) => store.update(slot, change),
    reserveCall: limit => store.reserveCall(limit),
  } : store;
  const handle = classic ? classicPreview(story, origin, send, assistant, sessions)
    : thinkingPreview(story, send, assistant, sessions, embedded ? undefined : onPlaytest, speech);
  const route = classic ? "/api/classic" : "/api/thinking";
  const cookie = classic ? "adventure_guest_live" : "__Host-thinking";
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
      if (classic || url.pathname !== "/api/thinking") return reject(404);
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
      ((speech || story.narration || story.effects) && !classic ? "; media-src 'self' blob:" : ""));
    return response;
  };
}
