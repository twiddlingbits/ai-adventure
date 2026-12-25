import { hasCatalog } from '../../game-server/shared/adventure-folder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { gameHandler } from '../../game-server/classic/game-api.ts';
import { memoryStore } from '../../game-server/storage/index.ts';
import { recordedMaster } from '../../scripts/classic/replay.mjs';
import { privateStories } from '../../game-server/classic/private-stories.ts';
import demo from '../../examples/classic/the-last-tram/tests/demo.case.json' with {type:'json'};
import { localLiveStories, rehearsal, rehearsalStories } from '../../scripts/classic/local-stories.mjs';

const origin = 'http://127.0.0.1:5173';
function client(handler, initialCookie = '') {
  let cookie = initialCookie;
  return {
    get cookie() { return cookie; },
    async send(body, expected = 200) {
      const response = await handler(new Request(origin + '/api/classic', {
        method:'POST', headers:{origin,cookie,'content-type':'application/json'}, body:JSON.stringify(body),
      }));
      const result = await response.json();
      assert.equal(response.status, expected, JSON.stringify(result));
      if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
      return result;
    },
  };
}
function command(game, action, text = '') {
  return {action,text,runId:game.runId,revision:game.revision,requestId:crypto.randomUUID()};
}
test('recorded position checks outcomes, not a count or player wording', () => {
  const history = [];
  for (const turn of demo.turns) {
    assert.equal(rehearsal.next(history), turn.text);
    history.push({ input: 'a typo', reply: turn.replies.at(-1).text });
  }
  assert.equal(rehearsal.next(history), null);
  assert.equal(rehearsal.next([{input:'same length',reply:'Something else happened.'}]), null);
});
test('recorded route with zero model budget survives typo, retry, stale tabs, undo and reset', async () => {
  const handler = gameHandler({origin, mode:'local', maxCalls:0, store:memoryStore(),
    adventures:rehearsalStories,
    master:(reserve,history) => rehearsal.master(recordedMaster,history)});
  const a=client(handler), b=client(handler);
  const start=await a.send({action:'start',storyId:'the-last-tram'});
  const other=await b.send({action:'start',storyId:'the-last-tram'});
  // Words are not mapped to actions; even a typo advances the recorded pickup.
  const first=command(start,'submit','Tkae the token');
  let game=await a.send(first);
  assert.deepEqual(game.scene.inventory,['Brass token']);
  assert.deepEqual((await a.send(first)).scene,game.scene);
  assert.deepEqual((await b.send(command(other,'refresh'))).scene.inventory,[]);
  const secondTab=client(handler,a.cookie);
  assert.deepEqual((await secondTab.send(command(game,'refresh'))).scene.inventory,['Brass token']);
  game=await a.send(command(game,'submit','anything')); // Recorded move east.
  assert.equal(game.scene.location,'Platform');
  const blocked=await a.send(command(game,'submit','anything')); // Ring before payment.
  assert.match(blocked.transcript.at(-1).reply,/slot is empty/i);
  assert.deepEqual(blocked.scene.inventory,['Brass token']);
  await secondTab.send(command(game,'undo'),409);
  const undone=await a.send(command(blocked,'undo'));
  assert.equal(undone.scene.location,'Waiting room');
  assert.deepEqual(undone.scene.inventory,['Brass token']);
  await a.send(first,409);
  game=await a.send(command(undone,'submit','corrected words'));
  game=await a.send(command(game,'submit','anything'));
  game=await a.send(command(game,'submit','anything'));
  assert.deepEqual(game.scene.inventory,[]);
  game=await a.send(command(game,'submit','anything'));
  game=await a.send(command(game,'submit','anything'));
  assert.equal(game.scene.won,true);
  game=await a.send(command(game,'restart'));
  assert.equal(game.scene.location,'Waiting room');
  assert.deepEqual(game.scene.inventory,[]);
});

test('local playtest drafts start independently and stay out of offline and hosted selections', async () => {
  assert.deepEqual(rehearsalStories.map(s => s.id), ['the-last-tram']);
  const handler = gameHandler({origin, mode:'local', maxCalls:0, store:memoryStore(),
    ...localLiveStories(), master:() => { throw Error('no model expected'); }});
  const {stories} = await client(handler).send({action:'catalog'});
  const hollow = stories.find(s=>s.id==='the-hollow-that-answers');
  if (hasCatalog()) {
    assert.equal(hollow.difficulty,'Hard');
    assert.equal(hollow.duration,'10–15 min');
    assert.ok(hollow.description);
    assert.equal(hollow.cover, 'classic-the-hollow-that-answers.webp');
  } else assert.equal(hollow,undefined);
  assert.ok(stories.every(s=>s.illustrated === false && !('premise' in s) && !s.gmVoice));
  for (const storyId of ['telling-the-bees','last-proof','one-heartbeat','paper-moon']) {
    assert.equal(privateStories.some(s => s.id === storyId), false);
    const game = await client(handler).send({action:'start',storyId});
    assert.equal(game.revision, 0);
    assert.deepEqual(game.scene.inventory, []);
  }
});
