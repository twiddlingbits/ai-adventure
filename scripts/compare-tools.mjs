// Local synthetic evals only. No player transcripts, API payloads or auth in results.
import { appendFileSync } from "node:fs";
import { play, initialState } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import { callable } from "../backend/ai/callable.ts";
import { cases, games } from "./tool-cases.mjs";
import { vertex, rates } from "./vertex.mjs";

const [selection, variant = "paired", filter = ".*"] = process.argv
  .slice(2)
  .filter((arg) => arg !== "--serial");
if (!["cases", "games"].includes(selection) || !["paired", "baseline", "tools", "compact"].includes(variant))
  throw Error("Choose cases or games, paired/baseline/tools/compact, optional ID pattern.");
const rows = (selection === "games" ? games : await cases()).filter((c) => new RegExp(filter).test(c.id));
if (!rows.length) throw Error("No matching trials");
const meter = vertex(process.env);
const file = ".local-saves/" + selection + "-" + Date.now() + ".jsonl";
console.log("Private synthetic output", file, "USD per million", rates, "already metered", meter.total());

async function trial(sample, path, repeat) {
  const { id, adventure } = sample;
  let state = sample.state ?? initialState(adventure);
  const history = [...(sample.history ?? [])];
  let passed = true;
  for (const [index, text] of (sample.commands ?? [sample.text]).entries()) {
    const usage = [],
      actions = [];
    const row = { id, path, repeat, index, text, usage, actions, fallback: false, calls: 0 };
    const options = {
      direct: meter.transport((entry) => usage.push(entry)),
      history,
      retryInterpretation: true,
      compact: path === "compact",
      onFallback: () => {
        row.fallback = true;
      },
      trace: (name) => actions.push(name),
      reserve: async () => {
        if (++row.calls > 6) throw Error("call budget");
      },
    };
    const gm = path === "baseline" ? gemini(options) : callable(options);
    const start = Date.now();
    try {
      const result = await play(adventure, state, text, gm);
      state = result.state;
      history.push({ input: text, reply: result.reply });
      Object.assign(row, {
        reply: result.reply,
        outcome: result.event?.outcome,
        room: state.room,
        won: state.won,
        changed: result.event?.changed,
        correct: sample.correct ? sample.correct(result) : undefined,
        ...(sample.noAction &&
          path !== "baseline" && {
            appropriateTools: actions.every((call) => call === "inspect"),
          }),
      });
      if (row.correct === false || row.appropriateTools === false) passed = false;
    } catch (error) {
      row.error = error.category ?? error.name;
      row.correct = false;
      passed = false;
    }
    row.ms = Date.now() - start;
    appendFileSync(file, JSON.stringify(row) + "\n");
    if (row.error || state.won || state.lost) break;
  }
  console.log(path, id, repeat, passed && (!sample.commands || state.won) ? "PASS" : "FAIL", meter.total());
}

const queue = rows.flatMap((sample) => Array.from({ length: sample.repeat ?? 1 }, (_, i) => ({ sample, i })));
const paths = variant === "paired" ? ["baseline", "tools"] : [variant];
async function worker() {
  while (queue.length) {
    const { sample, i } = queue.shift();
    for (const path of i % 2 ? [...paths].reverse() : paths) await trial(sample, path, i);
  }
}
await Promise.all(Array.from({ length: process.argv.includes("--serial") ? 1 : 3 }, worker));
console.log("USD cumulative including outstanding holds", meter.total());
meter.close();
