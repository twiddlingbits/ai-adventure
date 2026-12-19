// What happens when the model names something the current tool lists do not offer?
// The tool schemas are sent with strict: false, so the lists advise the model and do not bind it.
// Uses the real callable adapter with an INJECTED LOCAL SUBSTITUTE that replays calls I wrote.
// Nothing here is live model behaviour. No network, credentials or spend.
//
//   node docs/build-plans/03e1-classic-readiness/claude-review/trace-hidden-id.mjs > docs/build-plans/03e1-classic-readiness/claude-review/observed-hidden-id.txt
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play, scriptedGM, scene } from '../../../../engine/index.ts';
import { callable } from '../../../../backend/ai/callable.ts';
import { fresh, advance } from '../../../../backend/run.ts';

const here = dirname(fileURLToPath(import.meta.url));
const story = JSON.parse(readFileSync(join(here, 'telling-the-bees.json'), 'utf8'));

async function attempt(title, prefix, text, args) {
  let run = fresh(story, 'Tester');
  for (const move of prefix) {
    const command = { action: 'submit', text: move, revision: run.revision, runId: run.runId, requestId: crypto.randomUUID() };
    run = advance(story, run, command, await play(story, run.state, move, scriptedGM));
  }
  const requests = [];
  const diagnostics = [];
  let i = 0;
  const direct = async (body) => {
    requests.push(JSON.parse(body));
    const output = i++ === 0
      ? [{ type: 'function_call', call_id: 'call_1', name: 'attempt_action', arguments: JSON.stringify(args) }]
      : [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '(substitute narration)' }] }];
    return new Response(JSON.stringify({ status: 'completed', model: 'local-substitute', output, usage: {} }), { status: 200 });
  };
  const gm = callable({ model: 'gpt-6.1-terra', direct, reserve: async () => {}, history: [], diagnose: (d) => diagnostics.push(d) });
  console.log(`\n================ ${title}\nstate reached offline by: ${prefix.join(' / ') || '(opening)'}\n--- PLAYER: ${text}\n    substitute calls attempt_action ${JSON.stringify(args)}`);
  const offered = requests;
  const before = JSON.stringify(run.state);
  try {
    const turn = await play(story, run.state, text, gm);
    const p = offered[0].tools.find((t) => t.name === 'attempt_action').parameters.properties;
    console.log(`    offered verbs: ${JSON.stringify(p.verb.enum)}`);
    console.log(`    offered targets: ${JSON.stringify(p.target.enum)}`);
    const sent = offered[1]?.input.at(-1);
    if (sent?.type === 'function_call_output') { const { briefing, ...result } = JSON.parse(sent.output); console.log(`    TOOL RESULT (without briefing): ${JSON.stringify(result)}`); }
    console.log(`    model requests: ${offered.length}`);
    if (diagnostics.length) console.log(`    diagnostics: ${JSON.stringify(diagnostics)}`);
    console.log(`  PLAYER READS: ${turn.reply}`);
    const { location, exits, inventory, won } = scene(story, turn.state);
    console.log(`  state: ${JSON.stringify({ location, exits, inventory, won })}`);
    console.log(`  state changed: ${JSON.stringify(turn.state) !== before}`);
  } catch (error) {
    console.log(`    model requests: ${offered.length}`);
    if (diagnostics.length) console.log(`    diagnostics: ${JSON.stringify(diagnostics)}`);
    console.log(`  TURN FAILED: ${error.name}: ${error.message} ${error.category ?? ''}`);
    console.log('  state changed: false (the caller keeps the previous state)');
  }
}

await attempt('H1 the hidden route, named by its ID before it is discovered', ['south'],
  'Crawl through the gap in the hedge.', { verb: 'move', target: 'gap' });
await attempt('H2 an object that does not exist', ['south'],
  'Pick up a stick.', { verb: 'take', target: 'stick' });
await attempt('H3 a story verb that is not offered in this location', [],
  'Knock on the hive.', { verb: 'knock', target: 'hive' });
await attempt('H4 an object that exists elsewhere', [],
  'Take the catching basket.', { verb: 'take', target: 'basket' });
