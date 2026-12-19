// Private local transport only. All live evaluations share a model, billing
// boundary and Priority PayGo headers. No gateway token or browser import.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { TurnError } from "../backend/failure.ts";

// Global Gemini 3.8 Flash Priority prices per million, including reasoning.
// https://cloud.google.com/model-garden/pricing
const multiplier = Date.now() >= Date.UTC(2027, 0, 1) ? 2 : 1;
export const rates = { input: 1.35 * multiplier, output: 6.75 * multiplier };
const micros = (input, output, tier) =>
  Math.ceil(
    tier === "ON_DEMAND"
      ? multiplier * (input * 0.75 + output * 3.75)
      : input * rates.input + output * rates.output,
  );

export const testingLimit = 10;
export function vertex(env, directory = ".local-saves", limit = testingLimit) {
  const { GOOGLE_CLOUD_PROJECT: project, GEMINI_API_KEY: key } = env;
  if (
    !key ||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project ?? "") ||
    env.GOOGLE_CLOUD_LOCATION !== "global" ||
    env.GEMINI_MODEL !== "gemini-3.8-flash" ||
    env.VERTEX_AI_LLM_REQUEST_TYPE !== "shared" ||
    env.VERTEX_AI_LLM_SHARED_REQUEST_TYPE !== "priority" ||
    !Number.isFinite(limit) ||
    limit <= 0 ||
    limit > testingLimit
  )
    throw new Error("Check the private local Vertex settings.");
  const url =
    "https://aiplatform.googleapis.com/v1/projects/" +
    project +
    "/locations/global/publishers/google/models/gemini-3.8-flash:generateContent";
  mkdirSync(directory, { recursive: true });
  // One persistent microdollar ledger shared across local processes. A crash,
  // timeout or missing receipt leaves the full reservation charged.
  const db = new DatabaseSync(join(directory, "vertex-3c1.sqlite"));
  db.exec(
    "PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS meter(id INTEGER PRIMARY KEY, spent INTEGER); INSERT OR IGNORE INTO meter VALUES(1,0)",
  );
  const charge = db.prepare("UPDATE meter SET spent=spent+? WHERE id=1 AND spent+? <= ?");
  const total = () => db.prepare("SELECT spent FROM meter WHERE id=1").get().spent / 1e6;
  function transport(record = () => {}) {
    return async (body, signal) => {
      const bytes = Buffer.byteLength(body);
      const max = JSON.parse(body).generationConfig?.maxOutputTokens;
      if (bytes > 80000 || !Number.isInteger(max) || max < 1 || max > 1024)
        throw new TurnError("invalid_reply");
      // Conservative text-only ceiling, including allowance for wire framing.
      const hold = micros(bytes + 2048, max);
      if (!charge.run(hold, hold, Math.floor(limit * 1e6)).changes) throw new TurnError("gateway");
      const entry = { micros: hold, bytes, reserved: true };
      const start = performance.now();
      try {
        const response = await fetch(url, {
          method: "POST",
          signal,
          redirect: "error",
          body,
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": key,
            "X-Vertex-AI-LLM-Request-Type": "shared",
            "X-Vertex-AI-LLM-Shared-Request-Type": "priority",
          },
        });
        entry.status = response.status;
        if (response.ok) {
          const data = await response.clone().json();
          const u = data.usageMetadata;
          if (
            Number.isSafeInteger(u?.totalTokenCount) &&
            Number.isSafeInteger(u?.promptTokenCount) &&
            u.promptTokenCount > 0 &&
            u.totalTokenCount >= u.promptTokenCount
          ) {
            const input = u.promptTokenCount,
              output = u.totalTokenCount - input;
            const actual = micros(input, output, u.trafficType);
            db.prepare("UPDATE meter SET spent=spent+? WHERE id=1").run(actual - hold);
            Object.assign(entry, {
              micros: actual,
              input,
              output,
              reserved: false,
              tier: u.trafficType,
              model: data.modelVersion,
            });
          }
        }
        return response;
      } finally {
        record({ ...entry, elapsedMs: Math.round(performance.now() - start), timedOut: signal?.aborted });
      }
    };
  }
  return { transport, total, limit, close: () => db.close() };
}
