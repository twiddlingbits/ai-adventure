// Local synthetic evals only. No player transcripts, API payloads or auth in results.
import { appendFileSync } from "node:fs";
import { play, initialState } from "../../engine/classic/index.ts";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { cases, games } from "../../tests/classic/cases/tool.mjs";
import { localModel } from "../../game-server/providers/local-model.mjs";

const [selection, variant = "tools", filter = ".*", model] = process.argv
  .slice(2)
  .filter((arg) => arg !== "--serial");
if (process.argv.slice(2).filter(arg => arg !== "--serial").length > 4 || !["cases", "games"].includes(selection) || !["tools", "compact"].includes(variant))
  throw Error("Choose cases or games, tools/compact, optional ID pattern and optional model ID.");
const rows = (selection === "games" ? games : await cases()).filter((c) => new RegExp(filter).test(c.id));
if (!rows.length) throw Error("No matching trials");
const meter = localModel(process.env, model);
const file = ".local-saves/" + selection + "-" + meter.name + "-" + Date.now() + ".jsonl";
console.log("Private synthetic output", file, "USD per million", meter.rates, "already metered", meter.total());

async function trial(sample, path, repeat) {
  const { id, adventure } = sample;
  let state = sample.state ?? initialState(adventure);
  const history = [...(sample.history ?? [])];
  let passed = true;
  for (const [index, text] of (sample.commands ?? [sample.text]).entries()) {
    const usage = [], actions = [], targets = [];
    const row = { model: meter.name, id, path, repeat, index, text, usage, actions, fallback: false, calls: 0 };
    const options = {
      model: meter.model, direct: meter.transport((entry) => usage.push(entry)),
      history,
      retryInterpretation: true,
      compact: path === "compact",
      onFallback: () => {
        row.fallback = true;
      },
      diagnose: (detail) => (row.diagnostics ??= []).push(detail),
      trace: (name, target) => { actions.push(name); targets.push(target); },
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
        ...(sample.coversTopic && { coversTopic: sample.coversTopic(result.reply) }),
        location: state.location,
        won: state.won,
        changed: result.event?.changed,
        correct: sample.correct ? sample.correct(result, index) : undefined,
        ...(sample.expectedActions && { appropriateTools: JSON.stringify(actions) === JSON.stringify(sample.expectedActions)
          && (!sample.checkTargets || sample.checkTargets(targets)) }),
        ...(sample.noAction && { appropriateTools: actions.every((call) => call === "inspect") }),
      });
      if (row.coversTopic === false) {
        console.warn("Review reply for missing context:", id, repeat);
        passed = false;
      }
      if (row.correct === false || row.appropriateTools === false) passed = false;
    } catch (error) {
      row.error = error.category ?? error.name;
      row.correct = false;
      passed = false;
    }
    row.ms = Date.now() - start;
    appendFileSync(file, JSON.stringify(row) + "\n");
    if (usage.some(u => u.status >= 400 && u.status < 500)) {
      console.warn("Provider rejected request, stopping queue");
      queue.length = 0;
      passed = false;
      break;
    }
    if (row.error === "model_timeout" && usage.filter((u) => u.timedOut).length >= 2 && queue.length) {
      console.warn("Two timeouts in one turn. Stopping before", queue.length, "queued trials. Recheck connectivity before resuming.");
      queue.length = 0;
    }
    if (state.won && sample.commands && index + 1 < sample.commands.length) {
      console.warn(id, "ended before the last requested command");
      passed = false;
    }
    if (row.error || state.won || state.lost) break;
  }
  if (sample.commands && sample.finish !== false && !state.won) passed = false;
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
