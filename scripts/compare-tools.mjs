// Local synthetic evals only. No player transcripts, API payloads or auth in results.
import { appendFileSync } from "node:fs";
import { play, initialState } from "../engine/index.ts";
import { callable } from "../backend/ai/callable.ts";
import { cases, games } from "./tool-cases.mjs";
import { vertex, rates } from "./vertex.mjs";

const [selection, variant = "tools", filter = ".*"] = process.argv
  .slice(2)
  .filter((arg) => arg !== "--serial");
if (!["cases", "games"].includes(selection) || !["tools", "compact"].includes(variant))
  throw Error("Choose cases or games, tools/compact, optional ID pattern.");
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
      diagnose: (detail) => (row.diagnostics ??= []).push(detail),
      trace: (name) => actions.push(name),
      reserve: async () => {
        if (++row.calls > 6) throw Error("call budget");
      },
    };
    const gm = callable(options);
    const start = Date.now();
    try {
      const result = await play(adventure, state, text, gm);
      state = result.state;
      history.push({ input: text, reply: result.reply, drops: result.event?.drops });
      Object.assign(row, {
        reply: result.reply,
        outcome: result.event?.outcome,
        room: state.room,
        won: state.won,
        changed: result.event?.changed,
        correct: sample.correct ? sample.correct(result, index) : undefined,
        ...(sample.expectedActions && { appropriateTools: JSON.stringify(actions) === JSON.stringify(sample.expectedActions) }),
        ...(sample.noAction && { appropriateTools: actions.every((call) => call === "inspect") }),
      });
      if (row.correct === false || row.appropriateTools === false) passed = false;
    } catch (error) {
      row.error = error.category ?? error.name;
      row.correct = false;
      passed = false;
    }
    row.ms = Date.now() - start;
    appendFileSync(file, JSON.stringify(row) + "\n");
    if (row.error === "model_timeout" && usage.filter((u) => u.timedOut).length >= 2 && queue.length) {
      console.warn("Two timeouts in one turn. Stopping before", queue.length, "queued trials. Recheck connectivity before resuming.");
      queue.length = 0;
    }
    if (row.error || state.won || state.lost) break;
  }
  if (sample.commands && !state.won) passed = false;
  if (!passed) process.exitCode = 1;
  console.log(path, id, repeat, passed ? "PASS" : "FAIL", meter.total());
}

const queue = rows.flatMap((sample) => Array.from({ length: sample.repeat ?? 1 }, (_, i) => ({ sample, i })));
async function worker() {
  while (queue.length) {
    const { sample, i } = queue.shift();
    await trial(sample, variant, i);
  }
}
await Promise.all(Array.from({ length: process.argv.includes("--serial") ? 1 : 3 }, worker));
console.log("USD cumulative including outstanding holds", meter.total());
meter.close();
