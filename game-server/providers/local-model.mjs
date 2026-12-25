import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultModel, openAIModel, openAITransport } from "./openai.ts";
import { metered } from "./meter.mjs";
import { vertex, rates } from "./vertex.mjs";

// Standard short-context USD per million tokens. Includes cache reads and writes.
// https://developers.openai.com/api/docs/pricing
const prices = {
  "gpt-5.4-mini": { input: 0.75, cached: 0.075, output: 4.5 },
  "gpt-6-luna": { input: 0.1, cached: 0.01, output: 0.5 },
  "gpt-6.1-terra": { input: 1, cached: 0.05, output: 5 },
  "gpt-6.3-astra": { input: 8, cached: 0.4, output: 40 },
};

export function localModel(env, name, directory = ".local-saves", openAILimit = 7) {
  if (name === "gemini-3.8-flash") return { ...vertex(env, directory), rates, name: "gemini-3.8-flash" };
  return openAIMeter(env, openAIModel(name ?? env.OPENAI_MODEL ?? defaultModel), directory, openAILimit);
}

// The rehearsal can compare Astra without changing the Classic model allowlist.
export function thinkingModel(env, model, trial = "04A") {
  if (!["gpt-6.1-terra", "gpt-6.3-astra"].includes(model)) throw Error("Unknown Thinking model");
  // A different working directory or blank checkout must not reset this trial's allowance.
  if (!["04A", "04B", "04C", "04C-play", "04D", "04G"].includes(trial)) throw Error("Unknown trial");
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const directory = trial !== "04A"
    ? join(dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"],
        { cwd: root, encoding: "utf8" }).trim()), ".local-saves")
    : join(root, ".local-saves");
  return openAIMeter(env, model, directory, { "04A":9.874114, "04B":2.50, "04C":5, "04C-play":5, "04D":10, "04G":3 }[trial], trial);
}

function openAIMeter(env, model, directory, openAILimit, trial) {
  if (!Number.isFinite(openAILimit) || openAILimit <= 0 || openAILimit > 100) throw Error("Invalid local meter limit");
  const price = prices[model];
  const allowFast = trial === "04C-play" || trial === "04G";
  const meter = metered({
    directory, file: "openai.sqlite", limit: openAILimit, trial,
    // Thinking may carry three full Unicode notebook drafts plus the original.
    // The meter reserves the actual bytes on every request.
    maxBytes: trial ? 256 * 1024 : undefined,
    rates: { ...price, input: price.input * 2.5 },
    send: openAITransport(env.OPENAI_API_KEY),
    maxTokens: b => b.model === model && b.store === false &&
      (b.service_tier === "default" || (allowFast && b.service_tier === "fast"))
      ? b.max_output_tokens : undefined,
    reserveMultiplier: request => request.service_tier === "fast" ? 2 : 1,
    receipt({ usage, model: served, service_tier: tier }, request) {
      const input = usage?.input_tokens, output = usage?.output_tokens;
      const details = usage?.input_tokens_details;
      // Explicit caching reports all four counts, even on a miss. Never
      // release the reservation if a missing or inconsistent count hides cost.
      if (request.prompt_cache_options?.mode === "explicit") {
        const short = details?.cache_write_tokens_details?.ttl_30m_tokens;
        const long = details?.cache_write_tokens_details?.ttl_12h_tokens;
        if (![details?.cached_tokens, details?.cache_write_tokens, short, long]
          .every(n => Number.isSafeInteger(n) && n >= 0) || short + long !== details.cache_write_tokens) return;
      }
      const cached = details?.cached_tokens ?? 0, writes = details?.cache_write_tokens ?? 0;
      const long = details?.cache_write_tokens_details?.ttl_12h_tokens ?? 0;
      const fast = allowFast && request.service_tier === "fast" && tier === "fast";
      if ((tier !== "default" && !fast) || typeof served !== "string" ||
          !(served === model || served.startsWith(model + "-")) ||
          ![input, output, cached, writes, long].every(n => Number.isSafeInteger(n) && n >= 0) ||
          !input || cached + writes > input || long > writes) return;
      const standard = (input - cached + 0.25 * writes + 1.25 * long) * price.input +
        cached * price.cached + output * price.output;
      const micros = Math.ceil(standard * (fast ? 2 : 1));
      return { micros, input, output, cached, writes, tier, model: served };
    },
  });
  return { ...meter, rates: price, name: model, model };
}
