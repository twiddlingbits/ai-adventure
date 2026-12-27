import { createHash, randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const model = "eleven_v4_turbo";
const format = "mp3_44100_128";
const headers = {
  "Content-Type": "audio/mpeg",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const unavailable = () => Error("Speech unavailable.");
const limited = () => Object.assign(Error("Speech limit reached."), { status: 429 });

// Only diagnostics constructed here can reach the private playtest log.
// Never copy a provider error message, request, response or voice ID.
const failures = new WeakMap();
export const speechFailure = error => failures.get(error);
function failure(reason, part, httpStatus) {
  const error = ["quota", "rate-limit", "allowance"].includes(reason) ? limited() : unavailable();
  failures.set(error, { reason, part, httpStatus });
  return error;
}

// ElevenLabs also uses 401 for a valid key that has exhausted its allowance.
async function refused(response, part) {
  const { status, body } = response;
  let reason = status === 429 ? "rate-limit" : [401,403].includes(status) ? "access" : "provider";
  if (body && [401,403,429].includes(status)) {
    try {
      const data = [];
      let size = 0;
      for await (const chunk of body) {
        if ((size += chunk.length) > 8192) break;
        data.push(chunk);
      }
      if (size <= 8192) {
        const detail = JSON.parse(Buffer.concat(data).toString()).detail;
        if (detail?.status === "quota_exceeded" || detail?.code === "quota_exceeded") reason = "quota";
      }
    } catch { /* A malformed refusal still has a usable HTTP status. */ }
  } else void body?.cancel().catch(() => {});
  return failure(reason, part, status);
}

// Copy only approved inputs before charging. A caller changing an array during
// playback cannot alter later requests, their reserved cost or the cache key.
function recording(scope, segments, maxBytes) {
  if (typeof scope !== "string" || !scope || !Array.isArray(segments) ||
      segments.length < 1 || segments.length > 8) throw unavailable();
  const parts = [];
  let characters = 0, calls = 0, localBytes = 0;
  const keys = [];
  for (const part of segments) {
    const { voice, text, audio } = part ?? {};
    if (audio!==undefined) {
      if (!(audio instanceof Uint8Array) || !audio.length || (localBytes+=audio.length)>maxBytes ||
          text!==undefined || voice!==undefined) throw unavailable();
      const copy = new Uint8Array(audio);
      keys.push({audio:createHash("sha256").update(copy).digest("hex")});
      parts.push({audio:copy});
      continue;
    }
    if (typeof voice !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(voice) ||
        typeof text !== "string" || !text.trim() || !text.isWellFormed()) throw unavailable();
    calls++;
    characters += text.length;
    keys.push({voice,text});
    parts.push({ voice, text });
  }
  // A nonempty response is required for every live part. Reject a mix
  // already too large before it can spend credits.
  if (localBytes && localBytes+calls>maxBytes) throw unavailable();
  const hash = createHash("sha256").update(JSON.stringify([1, model, format, scope, keys])).digest("hex");
  return { hash, parts, characters, calls };
}

// All listeners get the start of the recording, including those joining an
// in-progress request. Only the last listener leaving stops generation.
function broadcast() {
  const listeners = new Set();
  const chunks = [];
  const first = Promise.withResolvers();
  const stop = new AbortController();
  return {
    stop, chunks,
    async listen() {
      if (listeners.size >= 8 || stop.signal.aborted) throw limited();
      let listener;
      const stream = new ReadableStream({
        start(controller) {
          listener = controller;
          listeners.add(controller);
          for (const bytes of chunks) controller.enqueue(new Uint8Array(bytes));
        },
        cancel() {
          listeners.delete(listener);
          if (!listeners.size) stop.abort();
        },
      });
      // An HTTP denial or empty first response can still return a normal error.
      await first.promise;
      return new Response(stream, { headers });
    },
    write(bytes) {
      chunks.push(bytes);
      // A local renderer can hold a writable view of what it reads.
      for (const listener of listeners) listener.enqueue(new Uint8Array(bytes));
      first.resolve();
    },
    finish(error) {
      if (error) first.reject(error);
      for (const listener of listeners) error ? listener.error(error) : listener.close();
      listeners.clear();
    },
  };
}

/** Create once per local server or recording command. Every guest shares this allowance. */
export function createSpeech({ apiKey, directory, fetch = globalThis.fetch, characterLimit = 10_000,
    callLimit = 100, maxBytes = 16 * 1024 * 1024, timeoutMs = 45_000 }) {
  if (!directory || ![characterLimit, callLimit, maxBytes, timeoutMs].every(n => Number.isSafeInteger(n) && n >= 0))
    throw unavailable();
  const root = resolve(directory);
  const active = new Map();
  function cached(hash) {
    const dir = lstatSync(root, { throwIfNoEntry: false });
    if (!dir) return;
    if (!dir.isDirectory()) throw unavailable();
    const file = join(root, hash + ".mp3");
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info) return;
    if (!info.isFile() || !info.size || info.size > maxBytes || info.nlink !== 1) throw unavailable();
    return file;
  }

  function has(scope, segments) {
    try { return !!cached(recording(scope, segments, maxBytes).hash); }
    catch { return false; }
  }

  async function generate(job, parts) {
    const { signal } = job.stop;
    let bytes = 0;
    for (const { voice, text, audio } of parts) {
      job.part++;
      signal.throwIfAborted();
      if (audio) {
        bytes += audio.length;
        if (bytes > maxBytes) throw failure("size", job.part);
        job.write(audio);
        continue;
      }
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream?output_format=${format}`, {
        method: "POST", signal, redirect: "error",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", "Accept": "audio/mpeg" },
        body: JSON.stringify({ model_id: model, text }),
      });
      if (response.status !== 200) throw await refused(response, job.part);
      const length = response.headers.has("content-encoding") ? null : response.headers.get("content-length");
      if (!response.body || Number(length) > maxBytes - bytes ||
          response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "audio/mpeg") {
        void response.body?.cancel().catch(() => {});
        throw failure(Number(length) > maxBytes - bytes ? "size" : "format", job.part, 200);
      }
      const start = bytes;
      for await (const chunk of response.body) {
        signal.throwIfAborted();
        if (!chunk.byteLength) continue;
        bytes += chunk.byteLength;
        if (bytes > maxBytes) throw failure("size", job.part, 200);
        job.write(chunk);
      }
      if (bytes === start || (length !== null && Number(length) !== bytes - start))
        throw failure("incomplete", job.part, 200);
    }
  }

  async function run(job, hash, parts) {
    const timer = setTimeout(() => job.stop.abort(failure("timeout", job.part)), timeoutMs);
    const aborted = new Promise((_, reject) =>
      job.stop.signal.addEventListener("abort", () => reject(job.stop.signal.reason), { once: true }));
    try {
      await Promise.race([generate(job, parts), aborted]);
      job.stop.signal.throwIfAborted();
      job.part = undefined;
      const temp = join(root, randomUUID() + ".part");
      try {
        writeFileSync(temp, Buffer.concat(job.chunks), { flag: "wx", mode: 0o600 });
        renameSync(temp, join(root, hash + ".mp3"));
      } finally {
        try { unlinkSync(temp); } catch {}
      }
      job.finish();
    } catch (error) {
      job.stop.abort();
      job.finish(speechFailure(error) ? error : job.part ? failure("network", job.part) : failure("cache"));
    } finally {
      clearTimeout(timer);
      active.delete(hash);
    }
  }

  async function speak(scope, segments, observe = () => {}) {
    const { hash, parts, characters, calls } = recording(scope, segments, maxBytes);
    const previous = active.get(hash);
    if (previous) { observe("in-flight"); return previous.listen(); }
    try {
      const path = cached(hash);
      if (path) {
        observe("cached");
        // Only a local voice cache needs this API. Some serverless hosts lack it.
        const { openAsBlob } = await import("node:fs");
        return new Response(await openAsBlob(path), { headers });
      }
      mkdirSync(root, { recursive: true, mode: 0o700 });
    } catch { throw failure("cache"); }
    observe("live");
    if (!apiKey) throw unavailable();
    if (active.size >= 4 || characters > characterLimit || calls > callLimit) throw failure("allowance");
    // Reserve the full clip before any asynchronous work. A timeout, abort or
    // transport failure cannot tell us how much the upstream service billed.
    characterLimit -= characters;
    callLimit -= calls;
    const job = broadcast();
    job.part = 0;
    active.set(hash, job);
    const response = job.listen();
    void run(job, hash, parts);
    return response;
  }

  return { has, speak };
}
