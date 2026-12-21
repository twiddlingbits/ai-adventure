import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initialState, play, resolveProposal } from '../../engine/classic/index.ts';
import { action, operations } from './engine/operations.ts';
import { recordedMaster } from '../../scripts/classic/replay.mjs';

const bees = JSON.parse(readFileSync(new URL('../../adventures/classic/test/telling-the-bees/adventure.json', import.meta.url), 'utf8'));
const tram = JSON.parse(readFileSync(new URL('../../adventures/classic/test/the-last-tram/adventure.json', import.meta.url), 'utf8'));
function ready(story) {
  const state = initialState(story);
  state.location = 'yard';
  state.positions.basket = {kind:'held'};
  state.positions.swarm = {kind:'inside', container:'basket'};
  state.properties['swarm.calm'] = true;
  return state;
}
const straw = action('put','straw-hive',{parameters:{item:'swarm'}});
const painted = action('put','painted-hive',{parameters:{item:'swarm'}});

test('hive choices stay distinct and a numbered answer uses one narration request', async () => {
  for (const reverse of [false,true]) {
    const story = structuredClone(bees);
    if (reverse) { story.objects.reverse(); story.interactions.reverse(); }
    const options = reverse ? [painted,straw] : [straw,painted];
    const start = ready(story);
    const choice = await play(story,start,'Put the swarm in the hive',operations({kind:'clarify',options}));
    assert.match(choice.reply,/Which would you like\?/);
    assert.match(choice.reply,/straw hive/i);
    assert.match(choice.reply,/painted hive/i);
    assert.doesNotMatch(choice.reply,/try first|with the swarm|put@|straw-hive|painted-hive|tip the carried swarm/i);
    assert.deepEqual(choice.state.positions,start.positions);
    assert.equal(choice.state.pending.length,2);
    const report = {};
    const selected = await play(story,choice.state,reverse?'1':'2',recordedMaster([
      {narration:{outcome:'succeeded',line:'The bees settle in the painted hive.'}},
    ],{report}));
    assert.deepEqual(selected.state.positions.swarm,{kind:'inside',container:'painted-hive'});
    assert.equal(report.requests.length,1);
    assert.equal(report.fallback,undefined);
    assert.equal(selected.event?.answeredChoice,true);
    assert.match(selected.reply,/painted hive/i);
    const named = await play(story,choice.state,'straw hive',operations());
    assert.deepEqual(named.state.positions.swarm,{kind:'inside',container:'straw-hive'});
    for (const word of ['hive', 'put', 'swarm']) {
      const ambiguous = await play(story,choice.state,word,operations());
      assert.deepEqual(ambiguous.state.positions,start.positions);
      assert.equal(ambiguous.state.pending.length,2);
    }
    const other = await play(story,choice.state,'painted hive',operations());
    assert.deepEqual(other.state.positions.swarm,{kind:'inside',container:'painted-hive'});
    const invalid = {kind:'clarify',options:[straw,{...painted,target:'bars'}]};
    const before = structuredClone(start);
    assert.throws(() => resolveProposal(story,start,invalid), {name:'InvalidProposal'});
    assert.deepEqual(start,before);
  }
});

test('indoor and outdoor location answers use neutral wording', () => {
  const state=ready(bees);
  const answer=resolveProposal(bees,state,{kind:'question',topic:'location'});
  assert.equal(answer.reply,"You're at the bee yard.");
  const station = resolveProposal(tram, initialState(tram), action('move', 'sit')).state;
  const location = resolveProposal(tram, station, { kind: 'question', topic: 'location' });
  assert.match(location.reply, /waiting room/i);
  assert.match(location.reply, /wooden bench/i);
  assert.deepEqual(location.state, station);
});
