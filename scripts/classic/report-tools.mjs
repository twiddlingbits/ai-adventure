// Compare one isolated suite and one route suite per model, offline.
// Output is numeric and contains no text from prompts or replies.
import { readFileSync } from "node:fs";
import { cases, games } from "../../tests/classic/cases/tool.mjs";

const files = process.argv.slice(2);
if (!files.length || files.length % 2) throw Error("Supply pairs of cases and games JSONL files.");
const read = file => readFileSync(file, "utf8").trim().split(/\r?\n/).map(line => JSON.parse(line));
const key = r => [r.id, r.repeat, r.index].join("/");
const expected = (samples) => new Map(samples.flatMap(s =>
  Array.from({ length: s.repeat ?? 1 }, (_, repeat) =>
    (s.commands ?? [s.text]).map((text, index) => [key({ id: s.id, repeat, index }), text])).flat()));
const isolated = expected(await cases()), routes = expected(games);
const runs = [];
for (let i = 0; i < files.length; i += 2) {
  const trials = read(files[i]), trips = read(files[i + 1]);
  const rows = [...trials, ...trips], model = rows[0].model;
  for (const [suite, plan] of [[trials, isolated], [trips, routes]]) {
    if (!model || suite.some(r => r.model !== model || r.path !== "tools" || plan.get(key(r)) !== r.text) ||
        new Set(suite.map(key)).size !== suite.length) throw Error("Mismatched suite, input or repeated turn");
  }
  if (new Set(trials.map(key)).size !== isolated.size) throw Error("Incomplete isolated suite");
  for (const game of games) {
    const played = trips.filter(r => r.id === game.id);
    if (!played.length || played.some((r,i) => r.index !== i) ||
        (played.length !== game.commands.length && !played.at(-1).won && !played.at(-1).error))
      throw Error("Incomplete route " + game.id);
  }
  runs.push({ model, trials, trips, rows, keys: new Set(rows.map(key)) });
}
const sum = (rows, field) => rows.reduce((n, r) => n + (r[field] ?? 0), 0);
const pass = r => r.correct === true && r.appropriateTools !== false && !r.error;
for (const { model, trials, trips, rows } of runs) {
  const common = rows.filter(r => runs.every(g => g.keys.has(key(r))));
  const time = common.map(r => r.ms).sort((a, b) => a - b);
  const percentile = p => time[Math.ceil(time.length * p) - 1];
  const usage = common.flatMap(r => r.usage);
  const confirmed = usage.filter(u => !u.reserved);
  const micros = sum(confirmed, "micros");
  console.log(JSON.stringify({
    model, isolated: isolated.size, completedTrials: trials.length, passed: trials.filter(pass).length,
    routeTurns: trips.length, planned: routes.size, wins: trips.filter(t => t.won).length,
    onTimeWins: games.filter(g => trips.some(t => t.id === g.id && t.won && t.index === g.commands.length - 1)).length,
    errors: rows.filter(t => t.error).length, fallback: rows.filter(t => t.fallback).length,
    common: common.length, p50: percentile(.5), p95: percentile(.95), over10s: time.filter(t=>t>10000).length,
    calls: usage.length, shortcuts: common.filter(r => !r.calls).length,
    timeouts: usage.filter(u => u.timedOut).length, priority: usage.filter(u => u.tier === "ON_DEMAND_PRIORITY").length,
    input: sum(confirmed,"input"), cached: sum(confirmed,"cached"), output: sum(confirmed,"output"),
    usd: micros/1e6, usdPerThousand: micros/common.length/1000,
    held: (sum(usage, "micros") - micros)/1e6,
  }));
}
