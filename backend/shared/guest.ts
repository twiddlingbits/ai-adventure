import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { createClassicHandler } from "../classic/hosted.ts";
import { createThinkingHandler } from "../thinking/hosted.mjs";
import { postgresStore } from "../classic/storage/postgres.ts";
import type { Store } from "../classic/storage/index.ts";

type Engine = "classic" | "thinking";
type Counters = { minute: number; burst: number; hour: number; calls: number };

// Store one compressed document per guest and engine. Classic undo frames and
// restore points share long prefixes. Never decompress browser-provided data.
export function compact<T>(storage: Store<string>): Store<T> {
  const limit = 32 * 1024 * 1024;
  return {
    reserveCall: async () => false,
    update(key, change) {
      return storage.update(key, previous => {
        const decoded = previous === null ? null : JSON.parse(inflateRawSync(
          Buffer.from(previous, "base64"), {maxOutputLength: limit}).toString("utf8"));
        const {value, result} = change(decoded);
        if (value === null) return {value:null, result};
        const plain = Buffer.from(JSON.stringify(value));
        if (plain.length > limit) throw Error("Save too large");
        return {value:deflateRawSync(plain,{level:1}).toString("base64"), result};
      });
    },
  };
}

// The same database row serializes reservations across engines and workers.
// Each paid tool round and correction consumes one slot, including failed calls.
export async function admit(store: Store<Counters>, key: string, burst: number, hourly: number, at?: number) {
  if (!Number.isSafeInteger(hourly) || hourly < 1) return false;
  return store.update(key, value => {
    const minute = Math.floor((at ?? Date.now()) / 60000), hour = Math.floor(minute / 60);
    if (value && minute < value.minute) return {value, result:false};
    const recent = value?.minute === minute ? value.burst : 0;
    const calls = value?.hour === hour ? value.calls : 0;
    if (recent >= burst || calls >= hourly) return {value, result:false};
    if (key === "site-model-calls" && calls + 1 === Math.ceil(hourly * 0.8)) console.warn("Site at 80% of hourly model budget");
    return {value:{minute, burst:recent+1, hour, calls:calls+1}, result:true};
  });
}

// Load private files while the function module is initializing. Serverless
// workers can restrict filesystem reads once request handling begins.
export function loadClassic() {
  return JSON.parse(readFileSync(new URL("../../adventures/classic.json", import.meta.url), "utf8"));
}

export function loadThinking() {
  const data = JSON.parse(readFileSync(new URL("../../adventures/thinking.json", import.meta.url), "utf8"));
  for (const story of data.stories) {
    if (!story.art) continue;
    story.art.assets = new Map(story.art.assets.map(([file, info]: [string, object]) =>
      [file, {...info, bytes:readFileSync(new URL("../../adventures/" + story.id + "/" + file, import.meta.url))}]));
  }
  return data;
}
let pool: ReturnType<typeof postgresStore<string>>;
const fail = (status: number) => Response.json({error:"unavailable"}, {
  status, headers:{"Cache-Control":"no-store"},
});

export async function guest(engine: Engine, request: Request, catalog?: ReturnType<typeof loadThinking>) {
  if (new URL(request.url).pathname !== (engine === "classic" ? "/api/game" : "/api/thinking")) return fail(404);
  const {APP_ENVIRONMENT, APP_DATABASE_URL, APP_PUBLIC_HOST, PUBLIC_SITE_HOST, PUBLIC_ASSIGNED_HOST, PUBLIC_PLAY,
    PUBLIC_HOURLY_CALLS, LANTERN_OPENAI_BASE:baseUrl, LANTERN_OPENAI_TOKEN:apiKey} = process.env;
  if (APP_ENVIRONMENT !== "production" || !APP_DATABASE_URL || !APP_PUBLIC_HOST ||
      !baseUrl?.startsWith("https://") || !apiKey) return fail(503);
  // Turn Zero may use an internal URL for the incoming request. Trust only
  // configured public origins. A custom domain and the assigned host have
  // separate cookie jars.
  const origin = request.headers.get("origin") ?? "";
  const hosts = [APP_PUBLIC_HOST, PUBLIC_SITE_HOST, PUBLIC_ASSIGNED_HOST];
  if (request.method !== "GET" && !hosts.some(host => host && origin === "https://" + host))
    return fail(403);
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail(403);
  try {
    pool ??= postgresStore<string>(APP_DATABASE_URL);
    const counters = compact<Counters>(pool);
    const newGuest = () => admit(counters, "new-guests-" + engine, 90, 1200);
    const cookie = engine === "classic" ? "__Host-classic_guest" : "__Host-thinking";
    const token = request.headers.get("cookie")?.split(";").map(v => v.trim())
      .find(p => p.startsWith(cookie+"="))?.split("=")[1];
    const reserve = async () => {
      if (PUBLIC_PLAY !== "true" || !token || !/^[a-f0-9-]{36}$/.test(token)) return false;
      const key = "rate-" + createHash("sha256").update(cookie + token).digest("hex");
      if (!await admit(counters, key, 30, 600)) return false;
      const cap = Number(PUBLIC_HOURLY_CALLS);
      const allowed = await admit(counters, "site-model-calls", 90, cap);
      if (!allowed) console.warn("Site model call limit reached");
      return allowed;
    };
    if (engine === "classic") {
      if (request.method !== "POST") return fail(405);
      return await createClassicHandler({adventures:catalog, store:compact(pool), newGuest, reserve, apiKey, baseUrl, origin})(request);
    }
    return await createThinkingHandler({...catalog, store:compact(pool), newGuest, reserve, apiKey, baseUrl})(request);
  } catch (error) {
    console.error("Guest service unavailable",engine,error instanceof Error ? error.name : "unknown");
    return fail(503);
  }
}
