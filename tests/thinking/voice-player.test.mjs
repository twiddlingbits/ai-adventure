import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { automaticSpeech, speechQueue } from '../../player/thinking/voice.mjs';

const both = {replies:true, pictures:true};
const start = {
  revision:'start', game:{
    voice:true, scene:{image:'quay.webp', visibleObjects:[{image:'bell.webp'}], inventory:[]},
    reverse:{image:'shore.webp'}, history:[],
  },
};
const move = {
  revision:'move', game:{
    voice:true, scene:{image:'boat.webp', visibleObjects:[], inventory:[{image:'bell.webp'}]},
    history:[{handout:'map.webp'}], spokenWithReply:['map.webp'],
  },
};

test('autoplay follows accepted moves only, with independent choices and no duplicate pictures', () => {
  assert.deepEqual(automaticSpeech('start', null, start, {}), []);
  assert.deepEqual(automaticSpeech('start', null, start, both),
    [{reply:0},{image:'quay.webp'},{image:'bell.webp'}]);
  assert.deepEqual(automaticSpeech('move', start, move, {replies:true}), [{reply:1}]);
  assert.deepEqual(automaticSpeech('move', start, move, {pictures:true}),
    [{image:'map.webp'},{image:'boat.webp'}]);
  assert.deepEqual(automaticSpeech('move', start, move, both), [{reply:1},{image:'boat.webp'}]);
  for (const action of ['undo','resume','retry']) assert.deepEqual(automaticSpeech(action, move, start, both), []);
  assert.deepEqual(automaticSpeech('move', move, move, both), []);
  assert.deepEqual(automaticSpeech('move', start, {...move,game:{...move.game,voice:false}}, both), []);
  assert.deepEqual(automaticSpeech('turn', start, {...start,back:true}, both), [{image:'shore.webp'}]);
});

test('each distinct picture plays once and text openings need no art', () => {
  const scene = {image:'room.webp', visibleObjects:[{image:'a.webp'},{image:'b.webp'},{image:null}],
    inventory:[{image:'a.webp'}]};
  const gallery = {revision:'1', game:{voice:true, scene, history:[]}};
  assert.deepEqual(automaticSpeech('start', null, gallery, both),
    [{reply:0},{image:'room.webp'},{image:'a.webp'},{image:'b.webp'}]);
  const text = {revision:'2', game:{voice:true, scene:{inventory:['Bell']}, history:[]}};
  assert.deepEqual(automaticSpeech('start', null, text, both), [{reply:0}]);
});

test('a manual choice interrupts the current clip and skips the rest of its queue', async () => {
  const calls = [];
  const queue = speechQueue(() => {}, (revision, target, signal) =>
    new Promise(resolve => calls.push({revision, target, signal, resolve})));
  const auto = queue.start('1', [{reply:2}, {image:'a.webp'}, {image:'b.webp'}]);
  assert.equal(calls.length, 1);
  calls[0].resolve();
  await tick();
  assert.equal(calls.length, 2);
  const manual = queue.toggle('1', {reply:1});
  assert.equal(calls[1].signal.aborted, true);
  calls[1].resolve();
  await auto;
  assert.equal(calls.length, 3);
  assert.deepEqual(queue.active().target, {reply:1});
  queue.toggle('1', {reply:1});
  assert.equal(calls[2].signal.aborted, true);
  calls[2].resolve();
  await manual;
  assert.equal(queue.active(), null);
});

// No speech provider or sound device. These fixtures exercise the browser
// transport, including the timing of the first chunk and autoplay refusal.
function fakePlayer(t, {stream = false, blocked = false} = {}) {
  const clips = [], requests = [], events = [];
  class FakeAudio extends EventTarget {
    constructor() { super(); clips.push(this); }
    async play() {
      if (blocked) {
        blocked = false;
        throw new DOMException('tap required', 'NotAllowedError');
      }
      events.push('play');
    }
    pause() { events.push('pause'); }
    removeAttribute() {}
    load() {}
  }
  class FakeSource extends EventTarget {
    static isTypeSupported(type) { return type === 'audio/mpeg'; }
    constructor() { super(); queueMicrotask(() => this.dispatchEvent(new Event('sourceopen'))); }
    addSourceBuffer() {
      const buffer = new EventTarget();
      buffer.appendBuffer = bytes => {
        events.push(...bytes);
        queueMicrotask(() => buffer.dispatchEvent(new Event('updateend')));
      };
      return buffer;
    }
    endOfStream() { events.push('end'); }
  }
  const original = {Audio:globalThis.Audio, MediaSource:globalThis.MediaSource};
  Object.assign(globalThis, {Audio:FakeAudio, MediaSource:stream ? FakeSource : undefined});
  t.after(() => Object.assign(globalThis, original));
  t.mock.method(URL, 'createObjectURL', () => 'blob:test');
  t.mock.method(URL, 'revokeObjectURL', () => events.push('revoke'));
  let input;
  const body = new ReadableStream({start(controller) { input = controller; }});
  t.mock.method(globalThis, 'fetch', async (path, settings) => {
    requests.push({path, method:settings.method, body:JSON.parse(settings.body)});
    return new Response(body, {headers:{'Content-Type':'audio/mpeg'}});
  });
  return {input, clips, requests, events};
}

test('fetch sends only the revision and target and feeds MP3 chunks before the response closes', async t => {
  const {input, requests, clips, events} = fakePlayer(t, {stream:true});
  const queue = speechQueue(() => {});
  const done = queue.start('rev', [{section:'room',index:0}]);
  input.enqueue(Uint8Array.of(11));
  await tick();
  assert.deepEqual(requests, [{path:'/api/thinking', method:'POST', body:{
    action:'speak', revision:'rev', target:{section:'room',index:0},
  }}]);
  assert.deepEqual(events, ['play',11]);
  input.enqueue(Uint8Array.of(22));
  input.close();
  await tick();
  clips[0].dispatchEvent(new Event('ended'));
  await done;
  assert.deepEqual(events, ['play',11,22,'end','pause','revoke']);
});

test('Blob fallback reuses the same clip when a browser requires another tap', async t => {
  const {input, requests, clips, events} = fakePlayer(t, {blocked:true});
  const queue = speechQueue(() => {});
  const done = queue.start('rev', [{location:true}]);
  input.close();
  await tick();
  assert.ok(queue.active().resume);
  queue.toggle('rev', {location:true});
  await tick();
  clips[0].dispatchEvent(new Event('ended'));
  await done;
  assert.equal(requests.length, 1);
  assert.deepEqual(events, ['play','pause','revoke']);
});

test('a spending limit stops autoplay and leaves a local message without retrying', async t => {
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(null, {status:429}));
  const notices = [];
  const queue = speechQueue((_, message) => notices.push(message));
  await queue.start('rev', [{reply:1}, {image:'picture.webp'}]);
  assert.equal(send.mock.callCount(), 1);
  assert.equal(notices.at(-1), 'Voice limit reached.');
  assert.equal(queue.active(), null);
});
