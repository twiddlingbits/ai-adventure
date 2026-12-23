import { hasCatalog, catalogJSON } from "../../game-server/shared/adventure-folder.mjs";
// Synthetic routes only. Do not pass player logs to this runner.
import starterPaths from "../../authoring/classic/templates/tests/commands.json" with { type: "json" };
import { readFileSync } from "node:fs";
import { play, initialState } from "../../engine/classic/index.ts";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { localModel } from "../../game-server/providers/local-model.mjs";

function story(path, route, useCase = false) {
  const read = name => path.startsWith("catalog/")
    ? catalogJSON("classic/" + path.slice(8) + "/" + name + ".json")
    : JSON.parse(readFileSync(new URL("../../examples/classic/" + path + "/" + name + ".json", import.meta.url)));
  const commands = useCase ? read("tests/" + route + ".case").turns.map(t => t.text) : read("tests/commands")[route];
  return { adventure: read("adventure"), commands };
}
const routes = {
  paper: story("paper-moon", "win"),
  lantern: story("paper-moon", "alternative"),
  bees: story("telling-the-bees", "smoke", true),
  ferry: story("night-ferry", "direct_bun"),
  dragon: story("one-heartbeat", "win"),
  shed: story("the-customs-shed", "ordered"),
  cinema: story("cat-cinema", "direct"),
  whale: story("last-proof", "print", true),
  mouse: story("mouse-matinee", "win", true),
  bridge: story("toll-bridge", "explicit"),
  tram: story("the-last-tram", "nine"),
  ...(hasCatalog() ? { cave: story("catalog/the-hollow-that-answers", "echo") } : {}),
  starter: { adventure: JSON.parse(readFileSync(new URL("../../authoring/classic/templates/starter.json", import.meta.url))),
    commands: starterPaths.direct },
};
const [cap, ...names] = process.argv.slice(2);
const selected = names.length ? names : Object.keys(routes);
if (!cap || !selected.every(id => Object.hasOwn(routes, id))) throw Error("Specify the approved cumulative USD ceiling and optional route names.");
const meter = localModel(process.env, "gpt-6.1-terra", ".local-saves", Number(cap));
const before = meter.total();
let requests = 0;
try {
  for (const id of selected) {
    const { adventure, commands } = routes[id];
    let state = initialState(adventure);
    const history = [];
    for (const [index, text] of commands.entries()) {
      const usage = [], actions = [], diagnostics = [];
      const row = { id, index, text, actions, diagnostics, fallback: false };
      const gm = callable({ model: meter.model, history: history.slice(-3), retryInterpretation: true,
        direct: meter.transport(u => usage.push(u)), reserve: async () => { requests++; },
        trace: (name, target) => actions.push([name, target]),
        diagnose: d => diagnostics.push(d.reason), onFallback: () => { row.fallback = true; } });
      const start = performance.now();
      try {
        const result = await play(adventure, state, text, {
          ...gm,
          converse: (input, perform) => gm.converse(input, step => {
            const receipt = perform(step);
            if (receipt.result?.outcome === "blocked") {
              row.refusal = { step, observations: receipt.result.observations };
            }
            return receipt;
          }),
        });
        state = result.state;
        history.push({ input: text, reply: result.reply, drops: result.event?.drops });
        Object.assign(row, { outcome: result.event?.outcome, location: state.location, won: state.won, lost: state.lost,
          reply: result.reply, expectedWin: index === commands.length - 1 });
      } catch (e) {
        row.error = e.category ?? e.name;
      }
      row.ms = Math.round(performance.now() - start);
      row.requests = usage.length;
      row.usd = usage.reduce((sum, u) => sum + u.micros, 0) / 1e6;
      console.log(JSON.stringify(row));
      if (usage.some(u => u.reserved) || row.error === "gateway") throw Error("Check the reservation or transport before continuing.");
      if (row.error || row.lost || row.fallback || Boolean(row.won) !== row.expectedWin) process.exitCode = 1;
      if (row.error || state.won || state.lost) break;
    }
  }
} finally {
  console.log(JSON.stringify({ requests, estimatedUSD: meter.total() - before, total: meter.total() }));
  meter.close();
}
