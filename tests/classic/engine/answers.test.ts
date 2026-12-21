import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, type GameMaster } from '../../../engine/classic/index.ts';
import { action as op, operations } from './operations.ts';

import { puzzle, exactRiddle, conceptRiddle, offer, wrong, unclear } from './answers.ts';

test('exact answers retain spelling and leading zeros, and the inscription stays verbatim', async () => {
  const a = puzzle('exact', ['WON'], exactRiddle);
  const start = initialState(a);
  const view = briefing(a, start);
  assert.equal(Object.hasOwn(view.actions[0], 'argument'), false);
  assert.equal(view.actions[0].parameters?.answer.type, 'string');
  assert.equal(view.actions[0].parameters?.answer.gmInputGuidance, 'Copy the answer exactly as the player gave it.');
  assert.doesNotMatch(JSON.stringify(view), /WON|The answer is|accepted|wrong|unclear|Give the plaque one answer|stays dark/);
  const missing = resolveProposal(a, start, offer);
  assert.equal(missing.reply, unclear);
  assert.deepEqual(missing.state, start);
  const read = await play(a, start, 'read plaque', operations(op("examine", "gate")));
  assert.ok(read.reply.includes(exactRiddle));
  const one = await play(a, read.state, 'ONE', operations(op("answer", "gate", { parameters: { answer: 'ONE' } })));
  assert.equal(one.reply, wrong);
  assert.equal(one.state.properties['gate.open'], false);
  const won = await play(a, one.state, 'WON', operations(op("answer", "gate", { parameters: { answer: 'WON' } })));
  assert.equal(won.state.properties['gate.open'], true);
  assert.equal(won.state.attempts, undefined);
  const pickup = await play(a, won.state, 'take kite', operations(op("take", "kite")));
  assert.equal((await play(a, pickup.state, 'south', operations())).state.won, true);

  const code = puzzle('exact', ['0042'], 'Enter all four digits.');
  const short = await play(code, initialState(code), 'enter code 42', operations(op("answer", "gate", { parameters: { answer: '42' } })));
  assert.equal(short.reply, wrong);
  assert.equal((await play(code, short.state, 'enter code 0042', operations(op("answer", "gate", { parameters: { answer: '0042' } })))).state.properties['gate.open'], true);
});

test('a concept accepts an authored alternative and stays solvable after leaving and returning', async () => {
  const a = puzzle('concept', ['river', 'stream'], conceptRiddle);
  const initial = initialState(a);
  for (const input of [
    'What does the riddle mean?',
    'river or stream',
    'Is it a river or a stream?',
    'Quote “river”.',
    'answer "   "',
    'answer ""',
    "answer ''",
    'answer “”',
  ]) {
    const trial = await play(a, initial, input, operations());
    assert.equal(trial.state.properties['gate.open'], false, input);
    assert.equal(trial.state.attempts, undefined, input);
  }
  const read = await play(a, initial, 'read the gate', operations(op("examine", "gate")));
  const away = await play(a, read.state, 'east', operations());
  assert.equal(away.state.location, 'shelter');
  assert.equal(briefing(a, away.state).actions.length, 0);
  assert.doesNotMatch(resolveProposal(a, away.state, offer).reply, /Give the plaque one answer/);
  assert.equal((await play(a, away.state, 'Is it a river?', operations())).state.properties['gate.open'], false);
  const returned = await play(a, away.state, 'west', operations());
  assert.deepEqual(returned.state.clues, read.state.clues);
  for (const [input, answer] of [
    ['answer "  river  "', 'river'], ['Is it a river?', 'river'],
    ['Try a   river.', 'a   river'], ['I think it’s a stream.', 'stream'],
  ]) {
    const solved = await play(a, returned.state, input, operations(op('answer', 'gate', { parameters: { answer } })));
    assert.equal(solved.state.properties['gate.open'], true, input);
  }
});

test('a callable guess requires a verbatim, word-bounded span in the current command', async () => {
  const a = puzzle('concept', ['river', 'stream'], conceptRiddle);
  const start = initialState(a);
  const attempt = (text: string, answer: string) => play(a, start, text, {
    async converse(_input, perform) {
      perform({ ...offer, parameters: { answer } });
      return '';
    },
  });
  for (const input of [
    'What is the answer?',
    'Is it riverside?',
    'Is it a crossriver?',
    'Is it riveré?',
    'Is it a RIVER?',
  ]) {
    const rejected = await attempt(input, 'river');
    assert.equal(rejected.reply, unclear, input);
    assert.deepEqual(rejected.state, start, input);
  }
  assert.equal((await attempt('Is it a river?', 'river')).state.properties['gate.open'], true);
  assert.equal((await attempt('Is it a RIVER?', 'RIVER')).state.properties['gate.open'], true);
  assert.equal((await attempt('I’ll pencil river onto the plaque in my smallest handwriting.', 'river'))
    .state.properties['gate.open'], true);
  assert.equal((await attempt('I’ll write riverbed; the answer I submit is river.', 'river'))
    .state.properties['gate.open'], true);
  assert.equal((await attempt('My answer\nriver', 'river')).state.properties['gate.open'], true);
  assert.throws(() => resolveProposal(a, start, { ...offer, answer: 'river' }, 'river'), /invalid interpretation/);
  assert.equal(resolveProposal(a, start, { ...offer, parameters: { answer: 'river' } }).state.properties['gate.open'], false);
  assert.equal((await attempt('Is it a stream?', 'river')).state.properties['gate.open'], false);
  const forgedSequence = await play(a, start, 'take kite and look', operations(
    op('take', 'kite'), op('answer', 'gate', { parameters: { answer: 'river' } }),
  ));
  assert.equal(forgedSequence.state.positions.kite.kind, 'held');
  assert.equal(forgedSequence.state.properties['gate.open'], false);
  await assert.rejects(play(a, start, 'river or stream', {
    async converse(_input, perform) {
      perform({
        kind: 'clarify',
        options: [
          { ...offer, parameters: { answer: 'river' } },
          { ...offer, parameters: { answer: 'stream' } },
        ],
      });
      return '';
    },
  }), /invalid interpretation/);
});

test('a callable GM decides whether lists, discussion, or quotes are answer attempts', async () => {
  const a = puzzle('concept', ['river', 'stream'], conceptRiddle);
  const start = initialState(a);
  // Live evaluations must check whether Gemini actually refrains from calling
  // the tool here. These injected choices only verify the engine boundary.
  for (const input of [
    'Is it a river or a stream?',
    'Quote “river”.',
    'Does the riddle mention a river?',
  ]) {
    const reply = 'Give me one answer when you are ready.';
    const result = await play(a, start, input, {
      async converse() { return reply; },
    });
    assert.deepEqual(result, { state: start, reply }, input);
  }
});

test('failed guesses offer graduated hints without revealing or performing a solution', async () => {
  const a = puzzle('exact', ['WON'], exactRiddle);
  let state = initialState(a);
  for (const count of [1, 2, 3]) {
    const trial = await play(a, state, 'ONE', operations(op("answer", "gate", { parameters: { answer: 'ONE' } })));
    assert.equal(trial.state.attempts?.count, count);
    assert.equal(trial.reply.includes('Type HINT'), count === 3);
    assert.doesNotMatch(trial.reply, /WON/);
    state = trial.state;
  }
  const writer: GameMaster = {
    async writeHint({ level, solutions }) {
      const steps = solutions[0].steps;
      assert.ok(steps.includes('The answer is WON.'));
      const text = { nudge: steps[0], clue: 'Listen for a word with the same sound.', solution: steps[1] }[level];
      return { kind: level, text };
    },
  };
  for (const [level, expected] of [['nudge', 'Read the whole'], ['clue', 'same sound']] as const) {
    const next = await play(a, state, 'hint', writer);
    assert.ok(next.reply.includes(expected));
    assert.doesNotMatch(next.reply, /WON/);
    assert.equal(next.state.advice.at(-1)?.level, level);
    state = next.state;
  }
  assert.equal(state.hintOffer, state.location);
  assert.doesNotMatch(JSON.stringify(briefing(a, state)), /WON/);
  const solution = await play(a, state, 'hint solution', writer);
  assert.match(solution.reply, /WON/);
  assert.equal(solution.state.properties['gate.open'], false);
  assert.match((await play(a, solution.state, 'journal', operations())).reply, /WON/);
});

test('authoring validation keeps player answers out of defaults, enums and legacy effects', () => {
  for (const override of [{ default: 'WON' }, { enum: ['WON'] }]) {
    const a = puzzle('exact', ['WON'], exactRiddle);
    Object.assign(a.interactions[0].parameters!.answer, override);
    assert.throws(() => initialState(a), /interactions\.answer\.parameters\.answer/);
  }
  for (const field of ['answer', 'sequence']) {
    const a = puzzle('exact', ['WON'], exactRiddle);
    Object.assign(a.interactions[0].effect!, { [field]: {} });
    assert.throws(() => initialState(a), new RegExp('interactions\\.answer\\.effect\\.' + field));
  }
  assert.throws(() => initialState(puzzle('concept', [], conceptRiddle)), /blockers.*parameters\.answer/);
});
