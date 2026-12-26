import assert from 'node:assert/strict';
import {test} from 'node:test';
import {openingProblem, postAction} from '../../player/thinking/requests.mjs';

const start = Object.freeze({action:'start', story:'boat', id:'request', revision:'old', model:'gm', fast:true});

test('a timed-out opening and a busy reply can be retried with the original request', async t => {
  const sends = [];
  const timeout = t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort());
  t.mock.method(globalThis, 'fetch', async (path, {signal,body}) => {
    assert.equal(path, '/api/thinking');
    sends.push(JSON.parse(body));
    if (sends.length === 1) signal.throwIfAborted();
    if (sends.length === 2) return Response.json({error:'busy'},{status:409});
    return Response.json({game:{opening:'On the jetty.'}, revision:'new'});
  });
  assert.deepEqual(await postAction(start,'gm'),{error:'interrupted'});
  assert.equal(timeout.mock.calls[0].arguments[0],60_000);
  timeout.mock.restore();
  const busy = await postAction(start,'gm');
  assert.match(openingProblem(busy.error), /still setting the scene/);
  assert.equal((await postAction(start,'gm')).revision,'new');
  assert.deepEqual(sends, [start,start,start]);
});

test('an incomplete response cannot replace a journey and a rejection stays distinct', async t => {
  const replies = [new Response('{'), Response.json({}), Response.json({error:'failed'},{status:409})];
  t.mock.method(globalThis,'fetch', async () => replies.shift());
  for (const error of ['interrupted','interrupted','failed']) {
    const result = await postAction(start,'gm');
    assert.equal(result.error,error);
    assert.match(openingProblem(result.error),/Check your internet connection/);
  }
});

test('a desktop assistant still has time to reply', async t => {
  const timeout = t.mock.method(AbortSignal,'timeout', () => new AbortController().signal);
  t.mock.method(globalThis, 'fetch', async () => Response.json({game:{}, revision:'new'}));
  await postAction({...start,model:'assistant'}, 'assistant');
  assert.equal(timeout.mock.calls[0].arguments[0],16 * 60_000);
});
