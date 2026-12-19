import assert from 'node:assert/strict';
import test from 'node:test';
import { gameHandler } from '../backend/game.ts';
import { memoryStore } from '../backend/storage/index.ts';
import { callable } from '../backend/ai/callable.ts';
import { privateStories } from '../backend/private-stories.ts';
import { rehearsalMaster } from '../scripts/rehearsal.mjs';

const origin = 'http://127.0.0.1:5173';
function fixtureMaster(replies, {reserve, history}) {
  let index = 0;
  return callable({ reserve, history, direct: async () => {
    const reply = replies[index++];
    if (!reply) throw Error('Missing recorded reply');
    const part = reply.call
      ? {functionCall:{name:reply.call.name,args:reply.call.arguments}}
      : {text:reply.text};
    return Response.json({candidates:[{finishReason:'STOP',content:{role:'model',parts:[part]}}]});
  }});
}
function client(handler, initialCookie = '') {
  let cookie = initialCookie;
  return {
    get cookie() { return cookie; },
    async send(body, expected = 200) {
      const response = await handler(new Request(origin + '/api/game', {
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
test('recorded rehearsal uses handler receipts, isolation, undo and restart', async () => {
  const handler = gameHandler({origin, mode:'local', maxCalls:80, store:memoryStore(),
    adventures:privateStories.filter(s => s.id === 'the-last-tram'),
    master:(reserve,history) => rehearsalMaster(fixtureMaster,reserve,history)});
  const a = client(handler), b = client(handler);
  const start = await a.send({action:'start',storyId:'the-last-tram'});
  const other = await b.send({action:'start',storyId:'the-last-tram'});
  const turn = command(start,'submit','take token');
  const taken = await a.send(turn);
  assert.deepEqual(taken.scene.inventory,['Brass token']);
  const replay = await a.send(turn);
  assert.deepEqual(replay.scene,taken.scene);
  assert.deepEqual((await b.send(command(other,'refresh'))).scene.inventory,[]);
  const reload = client(handler,a.cookie);
  assert.deepEqual((await reload.send(command(taken,'refresh'))).scene.inventory,['Brass token']);
  const blocked = await reload.send(command(taken,'submit','unrecorded move'));
  assert.match(blocked.transcript.at(-1).reply,/recorded case/i);
  assert.deepEqual(blocked.scene.inventory,['Brass token']);
  await a.send(command(taken,'undo'),409);
  const undone = await reload.send(command(blocked,'undo'));
  assert.deepEqual(undone.scene.inventory,[]);
  await reload.send(turn,409);
  const repeated = await reload.send(command(undone,'submit','take token'));
  assert.deepEqual(repeated.scene.inventory,['Brass token']);
  const reset = await reload.send(command(repeated,'restart'));
  assert.deepEqual(reset.scene.inventory,[]);
});
test('unrecorded input cannot choose an action', async () => {
  const handler = gameHandler({origin,mode:'local',maxCalls:80,store:memoryStore(),
    adventures:privateStories.filter(s => s.id === 'the-last-tram'),
    master:(reserve,history) => rehearsalMaster(fixtureMaster,reserve,history)});
  const a=client(handler);
  const start=await a.send({action:'start',storyId:'the-last-tram'});
  const blocked=await a.send(command(start,'submit','take the token'));
  assert.deepEqual(blocked.scene.inventory,[]);
  assert.match(blocked.transcript.at(-1).reply,/recorded case/i);
});

