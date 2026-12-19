import assert from 'node:assert/strict';
import test from 'node:test';
import story from '../adventures/the-last-tram/adventure.json' with { type: 'json' };
import { initialState, play, scene, scriptedGM } from '../engine/index.ts';

const call = 'Call and board the last tram';
const board = 'Board the tram';
const complete = 'Journey complete';
const token = 'Brass token';
const inscription = /One fare\. Two rings\./;
const glintUnderBench = /\bglints?\b.*\bbench\b/i;
const lettering = /\b(?:lettering|letters|writing|inscription)\b/i;
const stationary = /\b(?:still (?:across|on the far side|at the far side|there)|stationary|motionless|hasn['’]t (?:moved|budged)|has not moved|sits across|remains across|stays (?:put|across)|has stayed put)\b/i;
const arrival = /\b(?:arriv\w*|glides up|pulls in|draws up|rolls in|docks?|doors (?:slide |swing )?open|stop[s]? at the platform)\b/i;
const returnToPlatform = /\b(?:welcome back|back (?:at|on) the platform|return(?:ed)? to the platform|platform again)\b/i;
const nineTurns = [
  'examine token',
  'get token',
  'e',
  'eat the token',
  'okay, put the token in the slot',
  'funny.  ring the bell',
  'look arrond, is the tram moving?',
  'ring the bell again',
  'board the tram',
];

async function trace(commands, startingState = initialState(story)) {
  let state = startingState;
  const turns = [];
  for (const command of commands) {
    const { state: next, reply } = await play(story, state, command, scriptedGM);
    state = next;
    turns.push({ command, reply, view: scene(story, state) });
  }
  return { turns, state };
}

function assertNoClue(turns) {
  for (const { command, reply, view } of turns) {
    assert.doesNotMatch(`${reply}\n${view.description}`, inscription, command);
  }
}

test('the direct route preserves the opening, exact clue, arrival and ending', async () => {
  const opening = scene(story, initialState(story));
  assert.equal(opening.location, 'Waiting room');
  assert.match(opening.description, /OUT OF HOURS — SIGNAL FROM THE PLATFORM/);
  assert.match(opening.description, glintUnderBench);
  assert.deepEqual(opening.exits, ['East to platform']);
  assert.deepEqual(opening.inventory, []);
  assert.equal(opening.objective, call);
  assert.equal(opening.won, false);

  const { turns, state } = await trace([
    'Fish the coin out from under the bench.',
    'Head out to the platform.',
    'Inspect the box.',
    'Pay with the brass token.',
    'Ring the bell twice.',
    'Hop aboard.',
  ]);
  const [pickup, platform, clue, paid, arrived, won] = turns;
  assert.deepEqual(pickup.view.inventory, [token]);
  assert.doesNotMatch(pickup.view.description, glintUnderBench);
  assert.equal(platform.view.location, 'Platform');
  assert.deepEqual(platform.view.exits, ['West to waiting room']);
  assert.match(platform.view.description, /round brass slot/i);
  assertNoClue([pickup, platform]);
  assert.match(clue.reply, /tram emblem/i);
  assert.match(clue.reply, inscription);
  assert.deepEqual(clue.view.inventory, [token]);
  assert.deepEqual(paid.view.inventory, []);
  assert.equal(paid.view.objective, call);
  assert.match(arrived.reply, arrival);
  assert.equal(arrived.view.location, 'Platform');
  assert.equal(arrived.view.objective, board);
  assert.equal(arrived.view.won, false);
  assert.equal(won.view.won, true);
  assert.equal(won.view.objective, complete);
  assert.match(won.reply, /\b(?:toward home|carries you|departure|departs?|leaves?)\b/i);

  const { turns: afterVictory } = await trace(['ring again', 'go west'], state);
  for (const turn of afterVictory) assert.deepEqual(turn.view, won.view);
  assert.deepEqual(scene(story, initialState(story)), opening);
});

test('the detour preserves one token, rejects early attempts and keeps a paid ring across travel', async () => {
  const { turns } = await trace([
    'go east', 'ring the bell', 'board', 'west', 'take token', 'drop token', 'recover token', 'east',
    'drop token', 'recover token', 'pay', 'ring once', 'west', 'east', 'ring again', 'board',
  ]);
  const [platform, unpaid, early, waiting, , waitingFloor, , , platformFloor, , paid, firstRing, away, returned, arrived, won] = turns;
  assert.equal(platform.view.location, 'Platform');
  assert.match(unpaid.reply, /\bclick\w*\b.*\b(?:slot|empty)\b/i);
  assert.deepEqual(unpaid.view, platform.view);
  assert.match(early.reply, stationary);
  assert.deepEqual(early.view, platform.view);
  assert.match(waiting.view.description, glintUnderBench);
  for (const [index, turn] of turns.entries()) {
    assert.deepEqual(turn.view.inventory, [4, 6, 7, 9].includes(index) ? [token] : [], turn.command);
  }
  assert.equal(waitingFloor.view.location, 'Waiting room');
  assert.equal(platformFloor.view.location, 'Platform');
  for (const floor of [waitingFloor, platformFloor]) {
    assert.match(floor.view.description, /\bfloor\b.*\btoken\b|\btoken\b.*\bfloor\b/i);
    assert.doesNotMatch(floor.view.description, glintUnderBench);
  }
  assert.equal(paid.view.objective, call);
  assert.match(firstRing.reply, /\b(?:note|echo\w*|rings?)\b/i);
  assert.doesNotMatch(firstRing.reply, /\bclick\w*\b/i);
  assert.equal(firstRing.view.objective, call);
  assert.equal(away.view.location, 'Waiting room');
  assert.doesNotMatch(away.view.description, /\btoken\b/i);
  assert.equal(returned.view.location, 'Platform');
  assert.equal(returned.view.objective, call);
  assert.match(arrived.reply, arrival);
  assert.equal(arrived.view.objective, board);
  assert.equal(arrived.view.won, false);
  assert.equal(won.view.won, true);
  assertNoClue(turns);
});

test('wrong payment, exploratory language and compound commands preserve the player’s choice', async () => {
  const { turns } = await trace([
    'take token', 'pay now', 'east', 'pay with a credit card', 'Could I pay?', 'I say “pay”',
    'Use it', 'pay and board', 'first', 'ring twice', 'board',
  ]);
  const [pickup, remotePay, platform, card, question, quotation, ambiguous, compound, selected, arrived, won] = turns;
  assert.deepEqual(remotePay.view, pickup.view);
  for (const refused of [card, question, quotation, ambiguous, compound]) assert.deepEqual(refused.view, platform.view, refused.command);
  assert.match(ambiguous.reply, /\?/);
  assert.match(compound.reply, /\?/);
  assert.deepEqual(selected.view.inventory, []);
  assert.equal(selected.view.won, false);
  assert.equal(arrived.view.objective, board);
  assert.equal(won.view.won, true);
  assertNoClue(turns);
});

test('all nine exact inputs win without reading the inscription', async () => {
  const { turns } = await trace(nineTurns);
  const [emblem, pickup, platform, snack, payment, firstRing, observation, arrived, won] = turns;
  assert.match(emblem.reply, /tram emblem/i);
  assert.match(emblem.view.description, glintUnderBench);
  assert.doesNotMatch(pickup.view.description, glintUnderBench);
  assert.equal(platform.view.location, 'Platform');
  assert.doesNotMatch(platform.reply, returnToPlatform);
  assert.deepEqual(snack.view, platform.view);
  for (const [index, turn] of turns.entries()) {
    assert.deepEqual(turn.view.inventory, index >= 1 && index <= 3 ? [token] : [], turn.command);
  }
  for (const turn of [payment, firstRing, observation]) assert.equal(turn.view.objective, call, turn.command);
  assert.match(firstRing.reply, /\b(?:note|echo\w*|rings?)\b/i);
  assert.match(firstRing.reply, stationary);
  assert.match(observation.reply, stationary);
  assert.doesNotMatch(observation.reply, /\b(?:ring (?:again|twice)|another ring|two rings|signal box|waiting room)\b/i);
  assert.deepEqual(observation.view, firstRing.view);
  assert.match(arrived.reply, arrival);
  assert.equal(arrived.view.objective, board);
  assert.equal(arrived.view.won, false);
  assert.equal(won.view.objective, complete);
  assert.equal(won.view.won, true);
  assertNoClue(turns);
  assert.match(platform.reply, lettering);
  assert.match(platform.view.description, lettering);
});

test('a paid bell inspection points to the unread clue once and reading it keeps the first ring', async () => {
  const { turns: before, state } = await trace(nineTurns.slice(0, 6));
  const { turns } = await trace(['inspect the bell', 'What does that writing say?', 'ring the bell again', 'board the tram'], state);
  const [cue, discovery, arrived, won] = turns;
  assertNoClue([...before, cue]);
  assert.match(cue.reply, lettering);
  assert.deepEqual(cue.view, before.at(-1).view);
  assert.match(discovery.reply, inscription);
  assert.equal(discovery.view.objective, call);
  assert.equal(arrived.view.objective, board);
  assert.equal(won.view.won, true);
});

test('the incidental lettering cue is not offered again on inspection after reading and returning', async () => {
  const { turns } = await trace([
    'take token', 'east', 'pay', 'ring once', 'inspect the bell', 'inspect the bell',
    'What does that writing say?', 'west', 'east', 'inspect the bell', 'ring again', 'board',
  ]);
  const [, , , , firstCue, secondInspection, discovery, waited, returned, afterReturn, arrived, won] = turns;
  assert.match(firstCue.reply, lettering);
  assert.doesNotMatch(secondInspection.reply, /\b(?:glint\w*|catches? (?:the light|your eye))\b/i);
  assert.notEqual(secondInspection.reply, firstCue.reply);
  assert.match(discovery.reply, inscription);
  assert.equal(waited.view.location, 'Waiting room');
  assert.equal(returned.view.location, 'Platform');
  assert.equal(returned.view.objective, call);
  assert.doesNotMatch(afterReturn.reply, /\b(?:glint\w*|catches? (?:the light|your eye))\b/i);
  assert.notEqual(afterReturn.reply, firstCue.reply);
  assert.equal(arrived.view.objective, board);
  assert.equal(won.view.won, true);
});
