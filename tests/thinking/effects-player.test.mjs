import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { voiceControls } from '../../player/thinking/voice.mjs';

function scene(revision, ambience = 'loop-a', event = true) {
  return {revision, game:{
    history:[], effects:{ambience, event},
  }};
}

// Mount the actual panel. No audio device, server, saved game or provider.
function player(t, {optedIn = true, blocked = false, fixedVolume = false, respond} = {}) {
  class Element extends EventTarget {
    children = [];
    append(...nodes) { this.children.push(...nodes); }
    setAttribute(name, value) { this[name] = value; }
    remove() {}
  }
  const requests = [], audio = [], revoked = [];
  class Clip extends EventTarget {
    volume = 1;
    constructor() {
      super();
      if (fixedVolume) Object.defineProperty(this, 'volume', {writable:false});
      audio.push(this);
    }
    async play() {
      if (blocked) throw new DOMException('tap required', 'NotAllowedError');
      this.playing = true;
    }
    pause() { this.playing = false; }
    removeAttribute() {}
    load() {}
  }
  const storage = new Map();
  const split = Object.assign(new EventTarget(), {matches:true});
  if (optedIn) storage.set('thinking-recorded-effects', 'on');
  for (const [name, value] of Object.entries({
    document:Object.assign(new EventTarget(), {
      createElement:() => new Element(), querySelectorAll:() => [], body:{classList:{contains:() => false}},
    }),
    window:new EventTarget(), Audio:Clip, MediaSource:undefined,
    matchMedia:() => split,
    localStorage:{getItem:key => storage.get(key), setItem:(key,value) => storage.set(key, value)},
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  t.mock.method(URL, 'createObjectURL', () => 'blob:' + audio.length);
  t.mock.method(URL, 'revokeObjectURL', url => revoked.push(url));
  t.mock.method(globalThis, 'fetch', async (path, {method, body, signal}) => {
    requests.push({path, method, body:JSON.parse(body), signal});
    return respond?.(requests.at(-1).body.target) ?? new Response(null, {headers:{'Content-Type':'audio/mpeg'}});
  });
  const layout = new Element();
  const form = {before:node => { form.previous = node; }};
  const controls = voiceControls(form, layout);
  const [panel] = layout.children;
  const effects = () => panel.children.find(node => node.children.includes('Sound effects'));
  function toggle(on) {
    const label = effects();
    const [box] = label.children;
    box.checked = on;
    box.dispatchEvent(new Event('change'));
    label.dispatchEvent(new Event('change'));
  }
  const retry = () => panel.children.find(node => /sounds$/.test(node.textContent));
  return {controls, panel, split, form, requests, storage, effects, audio, revoked, toggle, retry, allow:() => { blocked = false; }};
}

test('effects-only games offer one free opt-in, never replaying an earlier event', async t => {
  const {controls, panel, effects, toggle, storage, requests, audio} = player(t, {optedIn:false});
  const others = scene('else');
  delete others.game.effects;
  controls.view(others);
  assert.equal(panel.hidden, true);
  const state = scene('one');
  controls.view(state);
  assert.equal(panel.hidden, false);
  assert.deepEqual(panel.children.filter(node => !node.hidden && node.children.length), [effects()]);
  assert.equal(effects().children[0].checked, false);
  controls.autoplay('start', null, state);
  assert.equal(requests.length, 0);
  toggle(true);
  controls.autoplay('start', null, state);
  await tick();
  assert.deepEqual([...storage], [['thinking-recorded-effects','on']]);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0], {path:'/api/thinking', method:'POST', signal:requests[0].signal,
    body:{action:'speak', revision:'one', target:{effect:'ambience'}}});
  assert.ok(audio[0].playing && audio[0].loop && audio[0].volume > 0 && audio[0].volume < 0.5);
  controls.view(others);
  assert.ok(effects().hidden && panel.hidden && !audio[0].playing);
  assert.equal(requests.length, 1);
});

test('a restored loop survives ordinary renders and accepted moves, with one event per new turn', async t => {
  const {controls, requests, audio, revoked} = player(t);
  const start = scene('1'), next = scene('2'), quiet = scene('3', null, false);
  controls.view(start);
  controls.autoplay('start', null, start);
  controls.view(start, true);
  controls.autoplay('start', null, start);
  await tick();
  assert.ok(audio[0].loop && !audio[1].loop);
  assert.ok(audio.every(clip => clip.playing));
  controls.view(next);
  controls.autoplay('move', start, next);
  await tick();
  assert.deepEqual(requests.map(r => r.body), [
    {action:'speak', revision:'1', target:{effect:'ambience'}},
    {action:'speak', revision:'1', target:{effect:'event'}},
    {action:'speak', revision:'2', target:{effect:'event'}},
  ]);
  assert.deepEqual(audio.map(clip => clip.playing), [true,false,true]);
  audio[2].dispatchEvent(new Event('ended'));
  controls.autoplay('move', start, next);
  controls.view(quiet);
  controls.autoplay('move', next, quiet);
  assert.deepEqual(revoked, ['blob:2','blob:3','blob:1']);
  assert.equal(requests.length, 3);
});

test('undo, resume, retry and page restoration only restore the current ambience', async t => {
  const {controls, requests, audio, toggle} = player(t);
  const first = scene('1'), next = scene('2','loop-b');
  controls.view(first);
  await tick();
  controls.view(next);
  assert.equal(audio[0].playing, false);
  for (const action of ['undo','resume','retry','turn']) controls.autoplay(action, first, next);
  controls.autoplay('move', next, next);
  await tick();
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(audio[1].playing, false);
  controls.view(first);
  controls.autoplay('move', next, first);
  assert.equal(requests.length, 2);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await tick();
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(audio[2].playing, false);
  window.dispatchEvent(new Event('pageshow'));
  await tick();
  toggle(false);
  assert.equal(audio[3].playing, false);
  toggle(true);
  await tick();
  controls.view(null);
  assert.equal(audio[4].playing, false);
  assert.deepEqual(requests.map(r => r.body.revision), ['1','2','1','1','1']);
  assert.ok(requests.every(r => r.body.target.effect === 'ambience'));
});

test('late responses cannot start after a scene change or disabling effects', async t => {
  const pending = [];
  const {controls, requests, toggle, audio} = player(t, {respond:() => new Promise(done => pending.push(done))});
  const state = scene('1');
  controls.view(state);
  controls.autoplay('start', null, state);
  controls.view(scene('2','different'));
  assert.deepEqual(requests.map(r => r.signal.aborted), [true,true,false]);
  toggle(false);
  assert.ok(requests[2].signal.aborted);
  for (const done of pending) done(new Response(null, {headers:{'Content-Type':'audio/mpeg'}}));
  await tick();
  assert.deepEqual(audio, []);
});

test('browser refusal keeps the fetched clips available for an explicit tap', async t => {
  const {controls, requests, retry, audio, allow} = player(t, {blocked:true});
  const state = scene('1');
  controls.view(state);
  controls.autoplay('start', null, state);
  await tick();
  assert.equal(retry().textContent, 'Play sounds');
  assert.equal(retry().hidden, false);
  allow();
  retry().dispatchEvent(new Event('click'));
  await tick();
  assert.ok(retry().hidden && audio.every(clip => clip.playing));
  assert.equal(requests.length, 2);
});

test('the same panel moves beside the mobile command, keeping the credit notice and effects independent', async t => {
  const {controls, panel, split, form, requests, retry, toggle} = player(t, {blocked:true});
  const state = scene('1');
  state.game.voice = true;
  controls.view(state);
  await tick();
  split.matches = false;
  split.dispatchEvent(new Event('change'));
  assert.equal(form.previous, panel);
  assert.ok(panel.children.some(node => !node.hidden && /ElevenLabs credits/.test(node.textContent)));
  assert.ok(!panel.children.some(node => node.className === 'voice-status' && node.textContent));
  assert.ok(!retry().hidden);
  toggle(false);
  assert.ok(retry().hidden);
  assert.deepEqual(requests.map(r => r.body.target), [{effect:'ambience'}]);
});

test('failed loads and decoding release resources and wait for a deliberate retry', async t => {
  let fail = true;
  const {controls, requests, retry, audio, revoked} = player(t, {respond:() => fail ? new Response(null, {status:404}) : null});
  controls.view(scene('1'));
  await tick();
  assert.equal(retry().textContent, 'Retry sounds');
  assert.equal(retry().hidden, false);
  controls.view(scene('1'));
  assert.equal(requests.length, 1);
  fail = false;
  retry().dispatchEvent(new Event('click'));
  await tick();
  assert.ok(audio[0].playing);
  audio[0].dispatchEvent(new Event('error'));
  assert.ok(!audio[0].playing && !retry().hidden);
  assert.deepEqual(revoked, ['blob:1']);
  controls.view(null);
  assert.equal(retry().hidden, true);
});

test('effects soften under narration and can be disabled without stopping speech', async t => {
  const {controls, audio, toggle, storage} = player(t);
  storage.set('thinking-recorded-replies', 'on');
  const state = scene('1');
  state.game.voice = true;
  state.game.recordings = {images:[],replies:[0],live:false};
  controls.view(state);
  await tick();
  const normal = audio[0].volume;
  controls.autoplay('start', null, state);
  await tick();
  const speech = audio.find(clip => clip.volume === 1);
  assert.equal(audio.filter(clip => clip.volume < normal).length, 2);
  assert.ok(speech.playing);
  speech.dispatchEvent(new Event('ended'));
  await tick();
  assert.equal(audio[0].volume, normal);
  const next = scene('2');
  next.game.voice = true;
  next.game.recordings = {images:[],replies:[0],live:false};
  controls.view(next);
  controls.autoplay('move', state, next);
  await tick();
  toggle(false);
  assert.deepEqual(audio.filter(clip => clip.playing).map(clip => clip.volume), [1]);
  controls.view(null);
});

test('fixed-volume devices keep effects audible until delayed speech actually starts', async t => {
  let deliver;
  const {controls, audio, storage} = player(t, {
    fixedVolume:true, respond:target => target.effect ? null : new Promise(done => { deliver = done; }),
  });
  storage.set('thinking-recorded-replies', 'on');
  const state = scene('1');
  state.game.voice = true;
  state.game.recordings = {images:[],replies:[0],live:false};
  controls.view(state);
  controls.autoplay('start', null, state);
  await tick();
  assert.deepEqual(audio.map(clip => clip.playing && !clip.muted), [true,true]);
  deliver(new Response(null, {headers:{'Content-Type':'audio/mpeg'}}));
  await tick();
  assert.ok(audio[0].muted && audio[1].muted && audio[2].playing);
  audio[2].dispatchEvent(new Event('ended'));
  await tick();
  assert.ok(!audio[0].muted && !audio[1].muted);
  controls.view(null);
});
