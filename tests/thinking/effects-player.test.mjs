import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { voiceControls } from '../../player/thinking/voice.mjs';

function scene(revision, ambience = 'loop-a', event = true) {
  return {revision, game:{
    history:[], effects:{hasEvents:true, hasBackground:true, ambience, event},
  }};
}

// Mount the actual panel. No audio device, server, saved game or provider.
function player(t, {muted = false, blocked = false, fixedVolume = false, mixer = false, respond} = {}) {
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
  let time = 0, frame = 0;
  const frames = new Map();
  function advance(ms) {
    time += ms;
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(run => run(time));
  }
  class Mixer {
    async resume() { this.state = 'running'; }
    createGain() { return {gain:{value:1},connect(){},disconnect(){}}; }
    createMediaElementSource(clip) {
      return {connect(node){ clip.level = node.gain; }, disconnect(){ clip.disconnected = true; }};
    }
  }
  const split = Object.assign(new EventTarget(), {matches:true});
  if (muted) storage.set('thinking-audio', 'off');
  for (const [name, value] of Object.entries({
    document:Object.assign(new EventTarget(), {
      createElement:tag => tag === 'audio' && fixedVolume ? Object.freeze({volume:1}) : new Element(),
      querySelector:() => null, querySelectorAll:() => [], body:{classList:{contains:() => false}},
    }),
    performance:{now:() => time}, requestAnimationFrame:run => { frames.set(++frame, run); return frame; },
    cancelAnimationFrame:id => frames.delete(id), AudioContext:mixer ? Mixer : undefined,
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
  const effects = () => panel.children[0];
  const channel = i => effects().children[1].children[i - 1];
  function toggle(on, i) {
    for (const row of i ? [channel(i)] : [channel(1),channel(2)]) {
      const box = row.children[0].children[0];
      box.checked = on;
      box.dispatchEvent(new Event('change'));
    }
  }
  function level(value) {
    const steps = channel(2).children[1].children;
    for (const input of steps) input.checked = input.value === String(value);
    steps[value - 1].dispatchEvent(new Event('change'));
  }
  const retry = () => panel.children.find(node => /sounds$/.test(node.textContent));
  return {controls, panel, split, form, requests, storage, effects, channel, audio, revoked, toggle, level, retry, advance, allow:() => { blocked = false; }};
}

test('an intro delays automatic speech only and Replay reuses the selected event without restarting speech or music', async t => {
  const {controls, audio, requests, toggle} = player(t);
  const state = scene('1');
  state.game.voice = true;
  controls.view(state);
  const intro = Promise.withResolvers();
  assert.ok(controls.autoplay('start',null,state,() => intro.promise));
  await tick();
  assert.deepEqual(requests.map(r => r.body.target), [{effect:'ambience'},{effect:'event'}]);
  const [music,event] = audio;
  event.currentTime = 6;
  event.pause();
  event.dispatchEvent(new Event('ended'));
  intro.resolve();
  await tick();
  const speech = audio[2];
  assert.ok(speech.playing);
  music.currentTime = 27;
  speech.currentTime = 3;
  controls.replayEvent();
  assert.ok(event.playing);
  assert.equal(event.currentTime,0);
  assert.equal(music.currentTime,27);
  assert.equal(speech.currentTime,3);
  assert.equal(requests.length,3);
  toggle(false,1);
  controls.replayEvent();
  assert.ok(!event.playing);
  toggle(true,1);
  controls.view(scene('2', 'loop-a', false));
  controls.replayEvent();
  assert.equal(requests.length,3);
  controls.view(null);
});

test('an explicit Replay after restoring a save fetches only its current event and shares an in-flight request', async t => {
  const {controls, requests, audio} = player(t);
  controls.view(scene('restored',null));
  assert.equal(requests.length,0);
  controls.replayEvent();
  controls.replayEvent();
  await tick();
  assert.equal(requests.length,1);
  assert.deepEqual(requests[0].body,{action:'speak',revision:'restored',target:{effect:'event'}});
  assert.ok(audio[0].playing);
  controls.view(null);
});

test('mute and subsequent moves cancel an intro before any speech request', async t => {
  const {controls, requests, toggle} = player(t);
  for (const action of ['mute','move']) {
    const state = scene(action, null, false);
    state.game.voice = true;
    controls.view(state);
    const intro = Promise.withResolvers();
    let wait;
    controls.autoplay('start',null,state,signal => { wait = signal; return intro.promise; });
    if (action === 'mute') { toggle(false,1); toggle(true,1); }
    else controls.view(state,true);
    assert.equal(wait.aborted,true);
    intro.resolve();
    await tick();
    assert.equal(requests.length,0);
  }
});

test('effects-only games respect a saved mute and never replay an earlier event', async t => {
  const {controls, panel, effects, channel, toggle, storage, requests, audio} = player(t, {muted:true});
  const others = scene('else');
  delete others.game.effects;
  controls.view(others);
  assert.equal(panel.hidden, true);
  const state = scene('one');
  controls.view(state);
  assert.equal(panel.hidden, false);
  assert.deepEqual(panel.children.filter(node => !node.hidden && node.children.length), [effects()]);
  assert.equal(channel(2).children[0].children[0].checked, false);
  controls.autoplay('start', null, state);
  assert.equal(requests.length, 0);
  toggle(true);
  controls.autoplay('start', null, state);
  await tick();
  assert.equal(storage.get('thinking-audio-narration'), 'on');
  assert.equal(storage.get('thinking-audio-background'), 'on');
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0], {path:'/api/thinking', method:'POST', signal:requests[0].signal,
    body:{action:'speak', revision:'one', target:{effect:'ambience'}}});
  assert.ok(audio[0].playing && audio[0].loop && audio[0].volume > 0 && audio[0].volume < 0.5);
  controls.view(others);
  assert.ok(effects().hidden && panel.hidden && !audio[0].playing);
  assert.equal(requests.length, 1);
});

test('when another tab changes the mix, the checkboxes, playback and squares agree', async t => {
  const {controls, audio, storage, channel, requests, advance} = player(t);
  const state = scene('1');
  state.game.voice = true;
  controls.view(state);
  controls.autoplay('start',null,state);
  await tick();
  const set = (name, value) => {
    const key = 'thinking-audio-' + name;
    storage.set(key,value);
    window.dispatchEvent(Object.assign(new Event('storage'), {key}));
  };
  set('narration','off');
  await tick();
  advance(500);
  assert.equal(channel(1).children[0].children[0].checked, false);
  const loop = audio.find(a => a.loop);
  assert.deepEqual(audio.filter(a => a.playing), [loop]);
  set('background-level','1');
  assert.equal(loop.volume, .05);
  assert.ok(channel(2).children[1].children[0].checked);
  set('background','off');
  assert.equal(channel(2).children[0].children[0].checked, false);
  assert.ok(!audio.some(a => a.playing));
  set('narration','on');
  assert.equal(requests.length, 3);
  storage.set('thinking-audio-background','on');
  storage.set('thinking-audio-background-level','3');
  window.dispatchEvent(Object.assign(new Event('pageshow'), {persisted:true}));
  await tick();
  assert.ok(channel(2).children[0].children[0].checked);
  assert.ok(audio[3].playing && audio[3].loop);
  assert.equal(audio[3].volume, .4);
  assert.equal(requests.length, 4);
  controls.view(null);
});

test('a stalled background request can be retried without a late duplicate', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  let deliver;
  const {controls, audio, retry, requests} = player(t, {respond:() =>
    deliver ? null : new Promise(resolve => { deliver = resolve; })});
  controls.view(scene('1'));
  t.mock.timers.tick(30_000);
  assert.ok(requests[0].signal.aborted);
  assert.equal(retry().textContent,'Retry sounds');
  assert.ok(!retry().hidden);
  retry().dispatchEvent(new Event('click'));
  deliver(new Response(null,{headers:{'Content-Type':'audio/mpeg'}}));
  await tick();
  assert.equal(audio.length,1);
  assert.ok(audio[0].playing && retry().hidden);
  controls.view(null);
});

test('history restoration sees the new mute before it requests a loop', async t => {
  const {controls, storage, requests, channel} = player(t);
  controls.view(scene('1'));
  await tick();
  window.dispatchEvent(new Event('pagehide'));
  storage.set('thinking-audio-background','off');
  window.dispatchEvent(Object.assign(new Event('pageshow'), {persisted:true}));
  assert.equal(requests.length, 1);
  assert.equal(channel(2).children[0].children[0].checked,false);
  controls.view(null);
});

test('Play sounds allows time for a tap, then times out if playback never starts', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {controls, audio, retry, requests} = player(t,{blocked:true});
  controls.view(scene('1'));
  await tick();
  t.mock.timers.tick(60_000);
  assert.equal(retry().textContent,'Play sounds');
  audio[0].play = () => new Promise(() => {});
  retry().dispatchEvent(new Event('click'));
  t.mock.timers.tick(30_000);
  assert.equal(retry().textContent,'Retry sounds');
  assert.ok(!retry().hidden && requests[0].signal.aborted);
  controls.view(null);
});

test('only background has three levels and changing them preserves full speech and the playhead', async t => {
  const {controls, audio, level, toggle, storage, requests, advance} = player(t);
  const state = scene('mix');
  state.game.voice = true;
  controls.view(state);
  controls.autoplay('start', null, state);
  await tick();
  advance(120);
  const loop = audio.find(clip => clip.loop);
  const event = audio.find(clip => !clip.loop && clip.volume < 1);
  const speech = audio.find(clip => clip.volume === 1);
  loop.currentTime = 19;
  assert.equal(loop.volume,0.1);
  for (const [step, volume] of [[1,0.025],[2,0.1],[3,0.2]]) {
    level(step);
    assert.equal(speech.volume,1);
    assert.equal(event.volume,0.275);
    assert.equal(loop.volume,volume);
  }
  assert.equal(loop.currentTime,19);
  assert.equal(requests.length,3);
  toggle(false,1);
  await tick();
  advance(500);
  assert.ok(loop.playing && !event.playing && !speech.playing);
  assert.equal(loop.volume,0.4);
  assert.ok(!storage.has('thinking-audio-narration-level'));
  assert.equal(storage.get('thinking-audio-background-level'),'3');
  for (const [step, volume] of [[1,0.05],[2,0.2],[3,0.4]]) {
    level(step);
    assert.equal(loop.volume,volume);
    assert.equal(loop.currentTime,19);
  }
  toggle(true,1);
  assert.equal(requests.length,3);
  const next = scene('next');
  next.game.voice = true;
  controls.view(next);
  controls.autoplay('move',state,next);
  await tick();
  toggle(false,2);
  assert.ok(!loop.playing && audio[3].playing && audio[4].playing);
  assert.ok(audio.slice(3).some(clip => clip.volume === 1));
  assert.equal(storage.get('thinking-audio-background'),'off');
  assert.equal(storage.get('thinking-audio-narration'),'on');
  controls.view(null);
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
  audio[0].currentTime = 17;
  next.game.scene = {location:'Another room with the same loop'};
  controls.view(next);
  assert.equal(audio[0].currentTime, 17);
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

test('one Play tap resumes blocked speech and sounds without conflicting notices or new requests', async t => {
  const {controls, panel, requests, retry, audio, allow} = player(t,{blocked:true});
  const state = scene('mix');
  state.game.voice = true;
  state.game.recordings = {images:[],replies:[0],live:false};
  controls.view(state);
  controls.autoplay('start',null,state);
  await tick();
  assert.equal(audio.length, 3);
  assert.ok(!panel.children.some(node => /playback blocked/i.test(node.textContent)));
  const play = panel.children.find(node => node.textContent === 'Play audio');
  assert.equal(play.hidden,false);
  allow();
  play.dispatchEvent(new Event('click'));
  await tick();
  assert.ok(audio.every(clip => clip.playing));
  assert.ok(retry().hidden && play.hidden);
  assert.equal(requests.length,3);
  controls.view(null);
});

test('the same Audio group moves with the mobile panel and handles blocked effects', async t => {
  const {controls, panel, split, form, requests, retry, toggle} = player(t, {blocked:true, muted:true});
  const state = scene('1');
  state.game.voice = true;
  controls.view(state);
  assert.equal(requests.length, 0);
  toggle(true);
  await tick();
  split.matches = false;
  split.dispatchEvent(new Event('change'));
  assert.equal(form.previous, panel);
  assert.equal(panel.children.filter(node => node.className === 'audio-option').length, 1);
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

test('music and events fade under narration and turning off Audio stops both', async t => {
  const {controls, audio, toggle, advance} = player(t);
  const state = scene('1');
  state.game.voice = true;
  state.game.recordings = {images:[],replies:[0],live:false};
  controls.view(state);
  await tick();
  const normal = audio[0].volume;
  controls.autoplay('start', null, state);
  await tick();
  const speech = audio.find(clip => clip.volume === 1);
  advance(60);
  assert.ok(audio[0].volume > normal/2 && audio[0].volume < normal);
  advance(60);
  assert.equal(audio[0].volume, normal/2);
  assert.ok(audio.every(clip => clip.playing && !clip.muted));
  assert.equal(audio.find(clip => clip !== speech && !clip.loop).volume, 0.55/2);
  assert.ok(speech.playing);
  speech.dispatchEvent(new Event('ended'));
  await tick();
  advance(250);
  assert.ok(audio[0].volume > normal/2 && audio[0].volume < normal);
  advance(250);
  assert.equal(audio[0].volume, normal);
  const next = scene('2');
  next.game.voice = true;
  next.game.recordings = {images:[],replies:[0],live:false};
  controls.view(next);
  controls.autoplay('move', state, next);
  await tick();
  assert.ok(audio.some(clip => clip.playing && clip.volume === 1));
  toggle(false);
  await tick();
  assert.ok(audio.every(clip => !clip.playing));
  controls.view(null);
});

for (const mode of ['stop', 'error', 'fixed']) test('live speech preserves the loop through '+mode, async t => {
  const {controls, audio, advance, toggle, panel, requests} = player(t, {fixedVolume:mode === 'fixed'});
  const state = scene('1', 'theme', false);
  state.game.voice = true;
  controls.view(state);
  toggle(true);
  await tick();
  const loop = audio[0];
  loop.currentTime = 23;
  const level = loop.volume;
  controls.autoplay('start', null, state);
  await tick();
  advance(120);
  assert.ok(loop.playing && !loop.muted);
  assert.equal(loop.volume, mode === 'fixed' ? level : level/2);
  if (mode === 'error') audio[1].dispatchEvent(new Event('error'));
  else panel.children.find(child => child.textContent === 'Stop audio').dispatchEvent(new Event('click'));
  await tick();
  advance(500);
  assert.ok(loop.playing && !loop.muted && !audio[1].playing);
  assert.equal(loop.volume, level);
  assert.equal(loop.currentTime, 23);
  assert.equal(requests.length, 2);
  controls.view(null);
});

test('fixed-volume devices use gain during delayed speech without muting, then release nodes', async t => {
  let deliver;
  const {controls, audio, advance, level} = player(t, {
    fixedVolume:true, mixer:true, respond:target => target.effect ? null : new Promise(done => { deliver = done; }),
  });
  const state = scene('1');
  state.game.voice = true;
  state.game.recordings = {images:[],replies:[0],live:false};
  controls.view(state);
  controls.autoplay('start', null, state);
  await tick();
  assert.deepEqual(audio.map(clip => clip.playing && !clip.muted), [true,true]);
  deliver(new Response(null, {headers:{'Content-Type':'audio/mpeg'}}));
  await tick();
  advance(120);
  assert.ok(audio.every(clip => clip.playing && !clip.muted));
  assert.equal(audio[0].level.value, 0.1);
  assert.equal(audio[1].level.value, 0.275);
  level(3);
  assert.equal(audio[0].level.value, 0.2);
  assert.equal(audio[2].volume, 1);
  assert.equal(audio[2].level, undefined);
  audio[2].dispatchEvent(new Event('ended'));
  await tick();
  advance(500);
  assert.equal(audio[0].level.value, 0.4);
  controls.view(null);
  assert.ok(audio[0].disconnected && audio[1].disconnected);
});
