// Shows exactly what the live Game Master would be sent and what the engine answers,
// using the real callable adapter with an INJECTED LOCAL SUBSTITUTE in place of the model.
// The substitute replays tool calls that I wrote. Nothing here is live model behaviour.
// No network, credentials or spend.
//
// Run from the repository root:
//   node docs/build-plans/03e1-classic-readiness/claude-review/trace-exchange.mjs > docs/build-plans/03e1-classic-readiness/claude-review/observed-exchange.txt
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play, scriptedGM } from '../../../../engine/index.ts';
import { callable } from '../../../../backend/ai/callable.ts';
import { fresh, advance } from '../../../../backend/run.ts';

const here = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(here, name), 'utf8'));
const act = (verb, target, extra = {}) => ({ call: { name: 'attempt_action', args: { verb, ...(target && { target }), ...extra } } });
const control = (kind, options) => ({ call: { name: 'game_control', args: { kind, ...(options && { options }) } } });
const say = (text) => ({ say: text });
const short = (value, n = 600) => { const s = JSON.stringify(value); return s.length > n ? s.slice(0, n) + ` …(+${s.length - n})` : s; };

async function reach(story, moves) {
  let run = fresh(story, 'Tester');
  for (const text of moves) {
    const command = { action: 'submit', text, revision: run.revision, runId: run.runId, requestId: crypto.randomUUID() };
    run = advance(story, run, command, await play(story, run.state, text, scriptedGM));
  }
  return run;
}

function diff(before, after) {
  const out = {};
  for (const key of new Set([...Object.keys(before ?? {}), ...Object.keys(after)]))
    if (JSON.stringify(before?.[key]) !== JSON.stringify(after[key])) out[key] = after[key];
  return out;
}

async function scenario({ title, file = 'telling-the-bees.json', prefix = [], turns, full = false }) {
  console.log(`\n\n================ ${title}\nfile: ${file}\nstate reached offline by: ${prefix.join(' / ') || '(opening)'}`);
  const story = load(file);
  let run = await reach(story, prefix);
  for (const { text, script, note } of turns) {
    console.log(`\n--- PLAYER: ${text}${note ? `\n    (${note})` : ''}`);
    const requests = [];
    let i = 0;
    const direct = async (body) => {
      const request = JSON.parse(body);
      requests.push({ request, chars: body.length });
      const step = script[i++] ?? say('(the substitute has no more scripted steps)');
      const json = step.json !== undefined;
      const output = step.call
        ? [{ type: 'function_call', call_id: 'call_' + i, name: step.call.name, arguments: JSON.stringify(step.call.args) }]
        : [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: json ? JSON.stringify(step.json) : step.say }] }];
      return new Response(JSON.stringify({ status: 'completed', model: 'local-substitute', output, usage: {} }), { status: 200 });
    };
    const history = run.history.slice(-3).map(({ input, reply, event }) => ({ input, reply, ...(event?.drops && { drops: event.drops }) }));
    const gm = callable({ model: 'gpt-6.1-terra', direct, reserve: async () => {}, history });
    let turn;
    try {
      turn = await play(story, run.state, text, gm);
    } catch (error) {
      console.log(`    TURN FAILED: ${error.name}: ${error.message} ${error.category ?? ''}`);
    }
    let previous;
    requests.forEach(({ request, chars }, n) => {
      const tools = request.tools ?? [];
      const sizes = { body: chars, instructions: request.instructions.length, input: JSON.stringify(request.input).length, tools: JSON.stringify(tools).length };
      console.log(`\n  [model request ${n + 1}] characters ${JSON.stringify(sizes)}`);
      if (n === 0) {
        const first = request.input[0].content;
        const opening = JSON.parse(first.replace(/^Respond in JSON\.\n/, ''));
        if (opening.briefing?.storyActions) {
          previous = opening.briefing;
          console.log(`    opening keys: ${Object.keys(opening).join(', ')}`);
          console.log(`    recent: ${short(opening.recent, 500)}`);
          if (full) console.log('    FULL BRIEFING:\n' + JSON.stringify(opening.briefing, null, 2).split('\n').map((l) => '      ' + l).join('\n'));
          // The scene text was `locationDescription` at 9642f5c. An uncommitted edit by another
          // session renamed it `currentLocationFacts` while this review was running. Print whichever exists.
          else console.log(`    briefing (selected): ${short({ ...(opening.briefing.locationDescription !== undefined ? { locationDescription: opening.briefing.locationDescription } : { currentLocationFacts: opening.briefing.currentLocationFacts }), carrying: opening.briefing.carrying, exits: opening.briefing.exits, routes: opening.briefing.routes, storyActions: opening.briefing.storyActions.map(({ id, target, argument, preconditionsMet, meaning }) => ({ id, target, argument, preconditionsMet, meaning })), remoteRefusalsWithoutCall: opening.briefing.remoteRefusalsWithoutCall, knownClues: opening.briefing.knownClues, pendingChoices: opening.briefing.pendingChoices }, 2200)}`);
        } else console.log(`    NARRATION REQUEST (second prompt path): ${short(opening, 1200)}`);
      }
      const action = tools.find((t) => t.name === 'attempt_action');
      if (action) {
        const p = action.parameters.properties;
        console.log(`    tools: ${tools.map((t) => t.name).join(', ')}`);
        console.log(`    attempt_action.verb enum: ${JSON.stringify(p.verb.enum)}`);
        console.log(`    attempt_action.target enum: ${JSON.stringify(p.target?.enum)}`);
        console.log(`    attempt_action other fields: ${Object.keys(p).filter((k) => k !== 'verb' && k !== 'target').map((k) => k + (p[k].enum ? '=' + JSON.stringify(p[k].enum) : '')).join(' | ')}`);
      } else console.log('    tools: none (final reply required)');
      const sent = request.input.at(-1);
      if (sent?.type === 'function_call_output') {
        const call = request.input.at(-2);
        const { briefing, ...result } = JSON.parse(sent.output);
        console.log(`    previous call: ${call.name} ${call.arguments}`);
        console.log(`    TOOL RESULT (without briefing): ${short(result, 1500)}`);
        console.log(`    briefing fields that changed: ${short(diff(previous, briefing), 1800)}`);
        previous = briefing;
      }
    });
    if (turn) {
      console.log(`\n  PLAYER READS: ${turn.reply}`);
      if (turn.event) console.log(`  event: ${short(turn.event, 500)}`);
      const { location, inventory, objective, won } = (await import('../../../../engine/index.ts')).scene(story, turn.state);
      console.log(`  state: ${JSON.stringify({ location, inventory, objective, won })}`);
      const command = { action: 'submit', text, revision: run.revision, runId: run.runId, requestId: crypto.randomUUID() };
      run = advance(story, run, command, turn);
    }
  }
}

const ORCHARD = ['take key', 'take smoker', 'light smoker', 'south', 'take basket', 'examine straw hive', 'gap'];
const HOME = [...ORCHARD, 'smoke swarm', 'take swarm', 'unbolt gate', 'west'];

await scenario({
  title: 'S1 valid compound order (four steps, later targets appear mid-turn)',
  prefix: ORCHARD, full: true,
  turns: [{
    text: 'Smoke the bees, shake them into the basket, unbolt the gate and carry them home through it.',
    script: [act('smoke', 'swarm'), act('take', 'swarm'), act('unbolt', 'gate'), act('move', 'west'),
      say('Smoke first, then a shake of the branch, and the whole humming lot drops into the basket. The bolt gives. You carry them west into the yard.')],
  }],
});

await scenario({
  title: 'S2a blocked first step, substitute obeys the stop',
  prefix: ['south'],
  turns: [{
    text: 'Go through the orchard gate and look for the bees.',
    script: [act('move', 'east'), say('The gate is bolted on the far side. You stay in the yard.')],
  }],
});

await scenario({
  title: 'S2b blocked first step, substitute ignores the stop and tries the later step first',
  prefix: ['south'],
  turns: [{
    text: 'Go through the orchard gate and look for the bees.',
    script: [act('move', 'east'), act('examine', 'hive'), say('never reached')],
    note: 'the second call arrives after stop=blocked',
  }],
});

await scenario({
  title: 'S2c wrong order: substitute does the later step before the blocked one',
  prefix: ORCHARD,
  turns: [{
    text: 'Go west through the gate, then unbolt it.',
    script: [act('unbolt', 'gate'), act('move', 'west'), say('You unbolt the gate and walk through.')],
    note: 'the engine cannot know the player asked for the crossing first',
  }],
});

await scenario({
  title: 'S3a ambiguous target: two hives, substitute asks through game_control clarify, player answers locally',
  prefix: HOME,
  turns: [
    { text: 'Put the swarm in the hive.',
      script: [control('clarify', [{ verb: 'house', target: 'hive', item: 'swarm' }, { verb: 'house-box', target: 'box', item: 'swarm' }])] },
    { text: '2', script: [{ json: { outcome: 'succeeded', line: 'The bees go into the painted box, slowly, like guests.' } }],
      note: 'a numbered answer is resolved by the engine, then narrated through the separate narration prompt' },
  ],
});

await scenario({
  title: 'S3b ambiguous target: substitute picks a verb and target that do not belong together',
  prefix: HOME,
  turns: [{ text: 'Put the swarm in the new hive.',
    script: [act('house', 'box', { item: 'swarm' }), say('That is not how it goes in.')] }],
});

await scenario({
  title: 'S3c ambiguous object: examine the hive',
  prefix: ['south'],
  turns: [{ text: 'Look at the hive.',
    script: [control('clarify', [{ verb: 'examine', target: 'hive' }, { verb: 'examine', target: 'box' }])] }],
});

await scenario({
  title: 'S4 follow-up questions answered without a tool',
  prefix: ['south', 'look'],
  turns: [
    { text: 'Which way did they go?', script: [say('Over the east hedge, one after another.')] },
    { text: 'Could I unbolt the gate from here?', script: [say('Not from this side. The bolt is on the orchard face.')] },
  ],
});

await scenario({
  title: 'S5a unsupported creative attempt, substitute answers in prose',
  prefix: ['south'],
  turns: [{ text: 'Reach through the bars with a stick and work the bolt back.',
    script: [say('You have no stick, and the bolt is a good arm and a half beyond the bars.')] }],
});

await scenario({
  title: 'S5b unsupported creative attempt, substitute calls the remote verb with a description',
  prefix: ['south'],
  turns: [{ text: 'Reach through the bars with a stick and work the bolt back.',
    script: [act('unbolt', undefined, { description: 'reach through the bars with a stick' }), say('No reaching it from here.')] }],
});

await scenario({
  title: 'S5c unsupported creative attempt, substitute reaches for the nearest verb and a local object',
  prefix: ['south'],
  turns: [{ text: 'Reach through the bars with a stick and work the bolt back.',
    script: [act('unbolt', 'bars'), say('The bars do not unbolt.')] }],
});

await scenario({
  title: 'S6 the wished action: the player tells the bees a lie',
  prefix: [...HOME, 'house the bees', 'knock', 'knock', 'knock'],
  turns: [{ text: 'Tell the bees that Tam has only gone to market and will be back by supper.',
    script: [act('tell', 'hive'), say('You tell them. The hum comes back and stays.')],
    note: 'the engine has no way to weigh the words; any tell call ends the game' }],
});

await scenario({
  title: 'S7 first draft: a discovery held only in "fact"',
  file: 'telling-the-bees.draft1.json', prefix: ['south'],
  turns: [{ text: 'Look closely at the old straw hive.',
    script: [act('examine', 'hive'), say('Dark straw, shiny with age, and T.W. cut into the stand.')] }],
});

await scenario({
  title: 'S8 counted action and an extra knock',
  prefix: [...HOME, 'house the bees'],
  turns: [{ text: 'Knock on the hive with the key, and knock again.',
    script: [act('knock', 'hive', { count: 1 }), act('knock', 'hive', { count: 1 }), say('Two raps. The hum breaks off.')] }],
});
