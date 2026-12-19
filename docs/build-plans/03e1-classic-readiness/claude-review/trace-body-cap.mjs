// Tests one inference from reading backend/ai/callable.ts: every tool result repeats the
// whole briefing, so a scene that PASSES the documented 9,000-character opening check can
// still push a legal five-step order past the 60,000-character request cap.
//
// Uses the real callable adapter with an INJECTED LOCAL SUBSTITUTE in place of the model.
// The substitute replays tool calls that I wrote. Nothing here is live model behaviour.
// No network, credentials or spend.
//
// Run from the repository root:
//   node docs/build-plans/03e1-classic-readiness/claude-review/trace-body-cap.mjs [yardDetails] [orchardDetails]
// It writes limits/bees-padded.json beside this file and prints the request sizes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play, scriptedGM, scene } from '../../../../engine/index.ts';
import { callable } from '../../../../backend/ai/callable.ts';
import { fresh, advance } from '../../../../backend/run.ts';

const here = dirname(fileURLToPath(import.meta.url));
const story = JSON.parse(readFileSync(join(here, 'telling-the-bees.json'), 'utf8'));
const [yardDetails = 7, orchardDetails = 12] = process.argv.slice(2).map(Number);

// Ordinary scenery an author might add: always visible, no rules, no new objects.
const scenery = [
  'Along the south wall the old beekeeper kept everything he ever meant to mend: a wheelbarrow with one handle, a stack of split slates, a mangle gone green, a chimney pot planted with thrift, and a row of empty skeps set upside down like bowls on a shelf. Rain has found all of it. Nothing here has moved in years, and the moss has started to treat the whole heap as a single thing.',
  'The eaves drip in a slow, uneven count even though it has not rained since morning. Under them the wall is furred with lichen in three colours, grey, mustard and a rust that comes off on the fingers. Swallows have built in the angle of the gutter. Their droppings have striped the whitewash, and a ladder with two rungs missing still leans where somebody last thought about doing something about it.',
  'A washing line runs from a hook in the cottage wall to a leaning ash pole. One peg still holds a glove by its cuff, bleached pale on the upper side and dark beneath. The pole has been wedged upright with stones more than once. Somebody has cut notches up its length, a child measured year by year, and the highest notch is no higher than your elbow.',
  'Thyme and marjoram have seeded themselves between the flagstones, and the whole yard smells of them when you walk. The flags are worn into shallow dishes along the path a person takes from the door to the hives and back, and nowhere else. A cracked saucer of water sits on the ground with pebbles in it so that small things can drink without drowning.',
  'Beyond the wall the land falls away to a river you can hear and cannot see. Rooks are arguing in the elms on the far bank. The light is the long, low kind that comes at the end of a dry day, and it lays the shadow of the cottage chimney across the whole width of the yard like the hand of a clock that nobody has wound.',
  'A water butt stands at the corner with a tin dipper hung on its rim. The water is brown and perfectly still, and holds a square of sky. Beside it someone has chalked a tally on the wall in fives, row after row, rubbed thin by weather. Whatever was being counted, the counting stopped part way through a five and was never taken up again.',
];

const padded = structuredClone(story);
padded.id = 'telling-the-bees-padded';
const pad = (id, count) => {
  const location = padded.locations.find((l) => l.id === id);
  for (let i = 0; i < count; i++) location.details.push({ if: [], text: scenery[i % scenery.length] });
};
pad('yard', yardDetails);
pad('orchard', orchardDetails);
mkdirSync(join(here, 'limits'), { recursive: true });
writeFileSync(join(here, 'limits', 'bees-padded.json'), JSON.stringify(padded, null, 2) + '\n');

const act = (verb, target, extra = {}) => ({ call: { name: 'attempt_action', args: { verb, ...(target && { target }), ...extra } } });
const say = (text) => ({ say: text });

async function reach(moves) {
  let run = fresh(padded, 'Tester');
  for (const text of moves) {
    const command = { action: 'submit', text, revision: run.revision, runId: run.runId, requestId: crypto.randomUUID() };
    run = advance(padded, run, command, await play(padded, run.state, text, scriptedGM));
  }
  return run;
}

async function order(title, prefix, text, script) {
  console.log(`\n================ ${title}\nstate reached offline by: ${prefix.join(' / ')}\n--- PLAYER: ${text}`);
  const run = await reach(prefix);
  const sizes = [];
  let i = 0;
  const direct = async (body) => {
    const request = JSON.parse(body);
    // What the same request would measure if only the newest tool result kept its briefing.
    const outputs = request.input.filter((item) => item.type === 'function_call_output');
    const saved = outputs.slice(0, -1).reduce((sum, item) => { const { briefing, ...rest } = JSON.parse(item.output); return sum + JSON.stringify(item.output).length - JSON.stringify(JSON.stringify(rest)).length; }, 0);
    sizes.push({ body: body.length, tools: (request.tools ?? []).length, newestOnly: body.length - saved, last: outputs.at(-1) ? JSON.stringify(outputs.at(-1).output).length : 0 });
    const step = script[i++] ?? say('(no more scripted steps)');
    const output = step.call
      ? [{ type: 'function_call', call_id: 'call_' + i, name: step.call.name, arguments: JSON.stringify(step.call.args) }]
      : [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: step.say }] }];
    return new Response(JSON.stringify({ status: 'completed', model: 'local-substitute', output, usage: {} }), { status: 200 });
  };
  const diagnostics = [];
  const gm = callable({ model: 'gpt-6.1-terra', direct, reserve: async () => {}, history: [], diagnose: (d) => diagnostics.push(d) });
  try {
    const turn = await play(padded, run.state, text, gm);
    sizes.forEach((s, n) => console.log(`  request ${n + 1} sent: ${s.body} characters${s.tools ? '' : ' (no tools, final reply)'}. If only the newest tool result kept its briefing: ${s.newestOnly}`));
    console.log(`  requests the substitute received: ${sizes.length} of ${script.length} scripted steps`);
    if (diagnostics.length) console.log(`  diagnostics: ${JSON.stringify(diagnostics)}`);
    console.log(`  PLAYER READS (${turn.reply.length} characters): ${turn.reply}`);
    if (turn.event) console.log(`  event: ${JSON.stringify(turn.event).slice(0, 400)}`);
    const { location, inventory, objective, won } = scene(padded, turn.state);
    console.log(`  state: ${JSON.stringify({ location, inventory, objective, won })}`);
  } catch (error) {
    sizes.forEach((s, n) => console.log(`  request ${n + 1} sent: ${s.body} characters${s.tools ? '' : ' (no tools, final reply)'}. If only the newest tool result kept its briefing: ${s.newestOnly}`));
    console.log(`  requests the substitute received: ${sizes.length} of ${script.length} scripted steps`);
    if (diagnostics.length) console.log(`  diagnostics: ${JSON.stringify(diagnostics)}`);
    console.log(`  TURN FAILED: ${error.name}: ${error.message} ${error.category ?? ''}`);
    const { location, inventory, objective, won } = scene(padded, run.state);
    console.log(`  state the caller still holds: ${JSON.stringify({ location, inventory, objective, won })}`);
  }
}

const ORCHARD = ['take key', 'take smoker', 'light smoker', 'south', 'take basket', 'examine straw hive', 'gap'];
console.log(`padding: yard +${yardDetails} details, orchard +${orchardDetails} details`);

await order(
  'B1 five-step order that crosses from the orchard into the yard',
  ORCHARD,
  'Smoke the bees, shake them into the basket, unbolt the gate, carry them home through it and tip them into the old straw hive.',
  [act('smoke', 'swarm'), act('take', 'swarm'), act('unbolt', 'gate'), act('move', 'west'), act('house', 'hive', { item: 'swarm' }),
    say('Smoke, a shake, the bolt, the gate, and the bees go home into the straw.')],
);

await order(
  'B2 the same order cut to three steps',
  ORCHARD,
  'Smoke the bees, shake them into the basket and unbolt the gate.',
  [act('smoke', 'swarm'), act('take', 'swarm'), act('unbolt', 'gate'), say('Smoke, a shake, and the bolt gives.')],
);
