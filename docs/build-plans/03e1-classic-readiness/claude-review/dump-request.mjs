// Prints one complete model request (system prompt, opening input and tool schemas) as the
// live Game Master would receive it, for a state reached with the offline runner.
// Local only: the injected substitute answers with one line of prose. No network or spend.
//
//   node docs/build-plans/03e1-classic-readiness/claude-review/dump-request.mjs > docs/build-plans/03e1-classic-readiness/claude-review/observed-request.txt
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play, scriptedGM } from '../../../../engine/index.ts';
import { callable } from '../../../../backend/ai/callable.ts';
import { fresh, advance } from '../../../../backend/run.ts';

const here = dirname(fileURLToPath(import.meta.url));
const story = JSON.parse(readFileSync(join(here, 'telling-the-bees.json'), 'utf8'));
const moves = ['take key', 'take smoker', 'light smoker', 'south', 'take basket', 'examine straw hive', 'gap', 'smoke swarm', 'take swarm', 'unbolt gate', 'west'];
let run = fresh(story, 'Tester');
for (const text of moves) {
  const command = { action: 'submit', text, revision: run.revision, runId: run.runId, requestId: crypto.randomUUID() };
  run = advance(story, run, command, await play(story, run.state, text, scriptedGM));
}
let seen;
const direct = async (body) => {
  seen ??= JSON.parse(body);
  return new Response(JSON.stringify({ status: 'completed', model: 'local-substitute', usage: {},
    output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'The yard waits.' }] }] }), { status: 200 });
};
const history = run.history.slice(-3).map(({ input, reply }) => ({ input, reply }));
await play(story, run.state, 'Put the swarm in the hive.', callable({ model: 'gpt-6.1-terra', direct, reserve: async () => {}, history }));
console.log(`state reached offline by: ${moves.join(' / ')}\nplayer text: Put the swarm in the hive.\n`);
console.log('======== SYSTEM PROMPT (instructions)\n' + seen.instructions);
console.log('\n======== OPENING INPUT\n' + JSON.stringify(JSON.parse(seen.input[0].content.replace(/^Respond in JSON\.\n/, '')), null, 1));
console.log('\n======== TOOLS\n' + JSON.stringify(seen.tools, null, 1));
console.log('\n======== OTHER REQUEST FIELDS\n' + JSON.stringify(Object.fromEntries(Object.entries(seen).filter(([k]) => !['instructions', 'input', 'tools'].includes(k))), null, 1));
