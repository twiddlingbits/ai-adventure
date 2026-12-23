// Live synthetic tests only. Run with node --env-file=game-server/.env scripts/classic/check-language.mjs wording
import { languageCases, languageTurn } from "../../tests/classic/cases/language.mjs";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { localModel } from "../../game-server/providers/local-model.mjs";

const samples = await languageCases(process.argv[2]);
const meter = localModel(process.env, process.env.EVAL_MODEL);
const before = meter.total();
let requests = 0, passed = 0;
try {
  for (const sample of samples) {
    const { history, id } = sample;
    const start = performance.now(), prior = requests;
    const sizes = [];
    const gm = callable({ model: meter.model, history, retryInterpretation: true,
      direct: meter.transport(),
      onRequestSize: n => sizes.push(n),
      reserve: async () => {
        if (requests >= 48 || meter.total() - before > 0.40) throw Error("Evaluation limit");
        requests++;
      } });
    const { correct, fallback, calls, turn } = await languageTurn(sample, gm);
    if (correct) passed++;
    console.log(JSON.stringify({id, correct, calls, requests:requests-prior,
      ms: Math.round(performance.now()-start), sizes, fallback, reply: turn.reply}));
  }
} finally {
  console.log(JSON.stringify({model:meter.name, passed, cases:samples.length, requests, estimatedUSD:meter.total()-before}));
  meter.close();
}
if (passed !== samples.length) process.exitCode = 1;
