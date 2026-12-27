import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { automaticSpeech, revealEnding, speechOptions, speechQueue, voiceControls } from '../../player/thinking/voice.mjs';

const start = {
  revision:'start', game:{
    voice:true, theme:'storybook', scene:{image:'quay.webp', visibleObjects:[{image:'bell.webp'}], inventory:[]},
    imageText:{'bell.webp':'A brass bell.'},reverse:{image:'shore.webp'}, history:[],
  },
};
const move = {
  revision:'move', game:{
    voice:true, theme:'storybook', scene:{image:'boat.webp', visibleObjects:[], inventory:[{image:'bell.webp'}]},
    imageText:{'bell.webp':'A brass bell.','map.webp':'A map.'},history:[{handout:'map.webp'}],
  },
};

test('an uncaptioned object has no empty reading in either view', () => {
  const game = structuredClone(start.game);
  game.imageText['bell.webp'] = null;
  for (const target of [{image:'bell.webp'},{section:'room',index:0}])
    assert.equal(speechOptions(game).canPlay(target), false);
});

test('only the accepted reply plays automatically, never item or handout descriptions', () => {
  assert.deepEqual(automaticSpeech('start', null, start), [{reply:0}]);
  assert.deepEqual(automaticSpeech('move', start, move), [{reply:1}]);
  for (const action of ['undo','resume','retry']) assert.deepEqual(automaticSpeech(action, move, start), []);
  assert.deepEqual(automaticSpeech('move', move, move), []);
  assert.deepEqual(automaticSpeech('move', start, {...move,game:{...move.game,voice:false}}), []);
  assert.deepEqual(automaticSpeech('turn', start, {...start,back:true}), []);
  const text = {revision:'2', game:{voice:true, scene:{inventory:['Bell']}, history:[]}};
  assert.deepEqual(automaticSpeech('start', null, text), [{reply:0}]);
});

test('examined objects keep manual caption playback after departure and never autoplay', () => {
  const examined = {image:'bell.webp', name:'Bell'};
  const game = {...start.game, scene:{inventory:[], visibleObjects:[]}, history:[{examined}]};
  assert.ok(speechOptions(game).canPlay({image:'bell.webp'}));
  assert.ok(!speechOptions({...game,history:[]}).canPlay({image:'bell.webp'}));
  assert.deepEqual(automaticSpeech('move', start, {revision:'2',game}), [{reply:1}]);
});

test('live speech offers every reply and item, with no separate reading for a location or its reverse', () => {
  for (const recordings of [undefined, {live:true, images:[], replies:[]}]) {
    const {canPlay, replies, live} = speechOptions({...start.game, recordings});
    assert.ok(replies && live);
    assert.ok(canPlay({reply:0}));
    assert.ok(canPlay({image:'bell.webp'}));
    assert.ok(!canPlay({image:'quay.webp'}));
    assert.ok(!canPlay({image:'shore.webp'}));
    assert.ok(!canPlay({location:true}));
    const text = speechOptions({voice:true, scene:{inventory:['Cup']}, history:[], recordings});
    assert.ok(text.canPlay({section:'inventory', index:0}));
    assert.ok(!text.canPlay({location:true}));
  }
});

test('recorded-only controls and autoplay require a matching recording for each available subject', () => {
  const recordings = {live:false, images:['bell.webp','quay.webp','shore.webp','map.webp'], replies:[0,2]};
  const first = {...start,game:{...start.game, recordings}};
  const second = {...move,game:{...move.game, recordings}};
  const {live, canPlay, replies} = speechOptions(second.game);
  assert.equal(live, false);
  assert.ok(replies);
  assert.ok(canPlay({reply:0}));
  assert.ok(!canPlay({reply:1}));
  assert.ok(!canPlay({reply:2}));
  assert.ok(canPlay({image:'bell.webp'}));
  assert.ok(!canPlay({section:'inventory',index:0}));
  assert.ok(!speechOptions(first.game).canPlay({image:'map.webp'}));
  assert.deepEqual(automaticSpeech('start', null, first), [{reply:0}]);
  assert.deepEqual(automaticSpeech('move', first, second), []);
});

test('only matching readings are available for partial recording packs', () => {
  for (const [replies, images, expected] of [
    [[], ['bell.webp'], [false, true]],
    [[0], ['quay.webp','shore.webp'], [true, false]],
    [[1], ['map.webp'], [false, false]],
  ]) {
    const game = {...start.game, recordings:{live:false, replies, images}};
    const options = speechOptions(game);
    assert.deepEqual([options.replies, options.canPlay({image:'bell.webp'})], expected);
    assert.ok(!options.canPlay({image:'quay.webp'}));
    assert.ok(!options.canPlay({image:'shore.webp'}));
  }
  assert.deepEqual(automaticSpeech('start', null,
    {...start,game:{...start.game, recordings:{live:false,images:[],replies:[]}}}), []);
});

function audioRows(player) {
  return player.panel.children[0].children[1].children;
}
function speechCheckbox(player) {
  return audioRows(player)[0].children[0].children[0];
}

function fakeControls(t) {
  class Element extends EventTarget {
    constructor(name = 'div') { super(); this.nodeName = name.toUpperCase(); }
    children = [];
    get childNodes() { return this.children; }
    get textContent() { return this.children.map(node => node.textContent).join(''); }
    set textContent(value) { this.replaceChildren(value); }
    append(...nodes) {
      for (const node of nodes) {
        if (typeof node === 'string') this.children.push({textContent:node});
        else { node.parentElement = this; this.children.push(node); }
      }
    }
    prepend(node) { node.remove(); node.parentElement = this; this.children.unshift(node); }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    isConnected = true;
    dataset = {};
    classes = new Set();
    classList = {
      add:name => this.classes.add(name), remove:name => this.classes.delete(name),
      contains:name => this.classes.has(name), toggle:(name, on) => on ? this.classes.add(name) : this.classes.delete(name),
    };
    getBoundingClientRect() {
      const top = this === stream ? 0 : (this.offset ?? 0) - stream.scrollTop;
      return {top, bottom:top + 20, height:20};
    }
    setAttribute(name, value) { this[name] = value; }
    click() { this.dispatchEvent(new Event('click')); }
    remove() {
      if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(node => node !== this);
      this.parentElement = null;
    }
  }
  const body = new Element();
  const stream = Object.assign(new Element(), {scrollTop:0, clientTop:0, clientHeight:80});
  const follow = Object.assign(new Element('button'), {hidden:true});
  const ending = Object.assign(new Element(), {hidden:true});
  const label = Object.assign(new Element(), {offset:100});
  const title = Object.assign(new Element(), {offset:130});
  const opening = new Element('p'), reply = new Element('p'), buttons = new Element();
  opening.textContent = 'The water stirs. The wind drops. The boat returns.';
  const thread = new Element('strong');
  thread.textContent = 'blue thread';
  reply.append('Collect the ', thread, '.\nWait for the bell. A curtain falls quietly.');
  const values = new Map();
  for (const [name, value] of Object.entries({
    document:{
      body, addEventListener(){}, createElement:name => new Element(name),
      querySelector:name => ({'#story-stream':stream, '#follow-narration':follow,
        '#ending':ending, '#ending-label':label, '#ending-title':title})[name],
      querySelectorAll:name => name === '.voice-play' ? buttons.children.filter(node => node.className === 'voice-play') : [opening, reply],
    },
    window:Object.assign(new EventTarget(), {visualViewport:new EventTarget()}),
    getComputedStyle:node => ({overflowY:node.overflowY ?? 'auto'}),
    matchMedia:() => Object.assign(new EventTarget(), {matches:true}),
    localStorage:{getItem:key => values.get(key), setItem:(key, value) => values.set(key, value)},
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const layout = new Element();
  const controls = voiceControls(null, layout);
  return {controls, layout, body, stream, follow, opening, reply, buttons, values, ending, label, title,
    reopen:() => voiceControls(null, new Element())};
}

test('the item Play control sits by the caption and stays out of silent location views', t => {
  const {controls} = fakeControls(t);
  controls.view(start);
  const placed = [];
  const description = {before: node => placed.push(node)};
  controls.viewer(description, {image:'quay.webp'}, 'the quay');
  assert.equal(placed.length, 0);
  controls.viewer(description, {image:'bell.webp'}, 'description of the bell');
  assert.equal(placed.length, 1);
  const [play, status] = placed[0].children;
  assert.match(play['aria-label'], /^Play description of the bell/);
  assert.equal(status.role, 'status');
});

test('Audio starts on and remembers both choices across games and reloads', t => {
  const {controls, layout, reopen} = fakeControls(t);
  const {requests} = fakePlayer(t, {stream:true});
  assert.equal(controls.panel, layout.children[0]);
  const free = {...start, game:{...start.game, recordings:{live:false, replies:[0], images:[]}}};
  controls.view(free);
  const checkbox = speechCheckbox(controls);
  assert.equal(checkbox.checked, true);
  checkbox.checked = false;
  checkbox.dispatchEvent(new Event('change'));
  controls.view(null);
  controls.view(start);
  assert.equal(checkbox.checked, false);
  controls.autoplay('start', null, start);
  assert.deepEqual(requests, []);
  const live = reopen();
  live.view(start);
  const next = speechCheckbox(live);
  assert.equal(next.checked, false);
  next.checked = true;
  next.dispatchEvent(new Event('change'));
  const recorded = reopen();
  recorded.view(free);
  assert.equal(speechCheckbox(recorded).checked, true);
});

test('an earlier explicit mute is honored until the player changes Audio', t => {
  const {values, reopen} = fakeControls(t);
  values.set('thinking-voice-audio', 'on');
  values.set('thinking-recorded-audio', 'off');
  const controls = reopen();
  controls.view(start);
  const checkbox = speechCheckbox(controls);
  assert.equal(checkbox.checked, false);
  checkbox.checked = true;
  checkbox.dispatchEvent(new Event('change'));
  assert.equal(speechCheckbox(reopen()).checked, true);
});

test('blocked storage still lets the player mute later games on this page', t => {
  const {reopen} = fakeControls(t);
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, get() { throw new Error('blocked'); }});
  const controls = reopen();
  controls.view(start);
  const checkbox = speechCheckbox(controls);
  assert.equal(checkbox.checked, true);
  checkbox.checked = false;
  checkbox.dispatchEvent(new Event('change'));
  controls.view(null);
  controls.view({...start, game:{...start.game, recordings:{live:false, replies:[0], images:[]}}});
  assert.equal(checkbox.checked, false);
});

test('one Audio group offers the available channels, with captions available on demand', t => {
  const {controls} = fakeControls(t);
  const [option] = controls.panel.children;
  controls.view(start);
  assert.equal(option.className, 'audio-option');
  assert.equal(option['aria-label'], 'Audio');
  const [foreground,background] = audioRows(controls);
  assert.equal(foreground.children[0].textContent, 'Narration/SFX');
  assert.equal(speechCheckbox(controls).checked, true);
  assert.equal(background.hidden, true);
  assert.equal(foreground.children.length, 1);
  assert.doesNotMatch(controls.panel.textContent, /credits/i);
  controls.view({...start, game:{...start.game, recordings:{live:false, replies:[], images:['bell.webp']}}});
  assert.equal(option.hidden, true);
  assert.equal(controls.panel.hidden, true);
  assert.ok(controls.canPlay({image:'bell.webp'}));
});

test('background alone has a level selector, defaults to normal and remembers the choice across reloads', t => {
  const {controls, values, reopen} = fakeControls(t);
  const steps = player => audioRows(player)[1].children[1].children;
  const selected = player => steps(player).find(step => step.checked).value;
  assert.deepEqual(steps(controls).map(step => step['aria-label']), [
    'Background: Quiet','Background: Normal','Background: Loud',
  ]);
  assert.equal(selected(controls), '2');
  const quiet = steps(controls)[0];
  quiet.checked = true;
  quiet.dispatchEvent(new Event('change'));
  assert.equal(selected(reopen()), '1');
  values.set('thinking-audio-background-level', '5');
  assert.equal(selected(reopen()), '3');
  values.set('thinking-audio-background-level', 'oops');
  assert.equal(selected(reopen()), '2');
});

test('a captions-only game exposes Stop for an on-demand reading without an empty audio panel', t => {
  const {controls, buttons} = fakeControls(t);
  const {requests} = fakePlayer(t, {stream:true});
  const state = {...start, game:{...start.game, recordings:{live:false, replies:[], images:['bell.webp']}}};
  controls.view(state);
  controls.autoplay('start', null, state);
  assert.equal(requests.length, 0);
  controls.attach(buttons, {image:'bell.webp'}, 'bell');
  buttons.children[0].click();
  assert.deepEqual(requests.map(request => request.body.target), [{image:'bell.webp'}]);
  assert.equal(controls.panel.hidden, false);
  buttons.children[0].click();
  assert.equal(controls.panel.hidden, true);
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
    duration = Infinity;
    currentTime = 0;
    advance(time, duration = this.duration) {
      this.currentTime = time;
      this.duration = duration;
      this.dispatchEvent(new Event('timeupdate'));
    }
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

async function listening(t, target, mobile = true) {
  const view = fakeControls(t);
  const player = fakePlayer(t, {stream:true});
  const {controls, buttons, body} = view;
  if (mobile) body.classList.add('mobile-game');
  controls.view(move);
  controls.attach(buttons, target, 'reading');
  const button = buttons.children[0];
  button.click();
  player.input.close();
  await tick();
  return {...view, button, audio:player.clips[0], requests:player.requests};
}

const highlighted = line => line.children.find(node => node.classList?.contains('narrating'));

test('silent ending scrolls just far enough for the rule and title, once', t => {
  const {stream, ending} = fakeControls(t);
  revealEnding();
  assert.equal(stream.scrollTop, 0);
  ending.hidden = false;
  revealEnding();
  assert.equal(stream.scrollTop, 78);
  revealEnding();
  assert.equal(stream.scrollTop, 78);
});

test('a short page keeps the ending rule below the header and above the keyboard', t => {
  const {stream, ending, label, title} = fakeControls(t);
  ending.hidden = false;
  stream.overflowY = 'visible';
  const page = document.scrollingElement = {clientHeight:300, scrollTop:0};
  Object.assign(window.visualViewport, {offsetTop:20, height:35, scale:1});
  for (const node of [label, title]) node.getBoundingClientRect = () =>
    ({top:node.offset - page.scrollTop, bottom:node.offset + 20 - page.scrollTop});
  revealEnding();
  assert.equal(stream.scrollTop, 0);
  assert.ok(label.getBoundingClientRect().top >= 20);
  assert.ok(label.getBoundingClientRect().bottom <= 55);
});

test('automatic narration respects scrolling while the final audio loads', async t => {
  const {controls, ending, stream, follow} = fakeControls(t);
  const {input, clips} = fakePlayer(t);
  ending.hidden = false;
  controls.view(move);
  assert.equal(controls.autoplay('move', start, move), true);
  stream.scrollTop = 15;
  input.close();
  await tick();
  assert.equal(follow.hidden, false);
  clips[0].dispatchEvent(new Event('ended'));
  await tick();
  assert.equal(stream.scrollTop, 15);
});

test('only a naturally completed final reading reveals the ending', async t => {
  const {audio, stream, ending} = await listening(t, {reply:1});
  ending.hidden = false;
  audio.advance(4, 4);
  assert.equal(stream.scrollTop, 0);
  audio.dispatchEvent(new Event('ended'));
  await tick();
  assert.equal(stream.scrollTop, 78);
});

for (const reason of ['earlier reply', 'manual scroll', 'stopped', 'replaced']) {
  test('leave the ending alone after ' + reason, async t => {
    const {audio, stream, ending, button, reply} = await listening(t, {reply:reason === 'earlier reply' ? 0 : 1});
    ending.hidden = false;
    if (reason === 'manual scroll') stream.scrollTop = 10;
    if (reason === 'stopped') button.click();
    if (reason === 'replaced') reply.isConnected = false;
    audio.dispatchEvent(new Event('ended'));
    await tick();
    assert.equal(stream.scrollTop, reason === 'manual scroll' ? 10 : 0);
  });
}

test('mobile narration follows the clock, yields to scrolling and resumes at the current phrase', async t => {
  const {audio, button, reply, opening, stream, follow, requests} = await listening(t, {reply:1});
  assert.equal(button.title, 'Stop reading');
  assert.equal(highlighted(opening), undefined);
  assert.equal(reply.textContent, 'Collect the blue thread.\nWait for the bell. A curtain falls quietly.');
  const [first, second, last] = reply.children.filter(node => node.nodeName === 'SPAN');
  assert.equal(highlighted(reply), first);
  assert.equal(first.children.find(node => node.nodeName === 'STRONG').textContent, 'blue thread');
  second.offset = 120;
  last.offset = 240;
  audio.advance(2); // No duration yet. About five words into the reading.
  assert.equal(highlighted(reply), second);
  assert.equal(stream.scrollTop, 100);
  stream.dispatchEvent(new Event('scroll'));
  assert.ok(follow.hidden);
  stream.scrollTop = 10;
  stream.dispatchEvent(new Event('scroll'));
  assert.ok(!follow.hidden);
  audio.advance(3, 4);
  assert.equal(highlighted(reply), last);
  assert.equal(stream.scrollTop, 10);
  follow.click();
  assert.equal(stream.scrollTop, 220);
  assert.ok(follow.hidden);
  assert.equal(requests.length, 1);
  audio.dispatchEvent(new Event('ended'));
  await tick();
  assert.equal(button.title, 'Play reading');
  assert.equal(highlighted(reply), undefined);
  assert.equal(reply.children[1].nodeName, 'STRONG');
  stream.scrollTop = 0;
  stream.dispatchEvent(new Event('scroll'));
  audio.advance(3.5);
  assert.ok(follow.hidden);
  assert.equal(stream.scrollTop, 0);
});

test('a late stream duration never sends the highlight or scroll position backward', async t => {
  const {audio, reply, stream, button} = await listening(t, {reply:1});
  const [, second, last] = reply.children.filter(node => node.nodeName === 'SPAN');
  second.offset = 120;
  last.offset = 240;
  audio.advance(3.5);
  assert.equal(highlighted(reply), last);
  assert.equal(stream.scrollTop, 220);
  audio.advance(3.6, 9);
  assert.equal(highlighted(reply), last);
  assert.equal(stream.scrollTop, 220);
  button.click();
  await tick();
});

test('the remaining reading time is shared among the words still to come', async t => {
  const {audio, reply, button} = await listening(t, {reply:1});
  audio.advance(2); // Five words read, seven left.
  audio.advance(2.1, 9);
  assert.equal(highlighted(reply).textContent, 'Wait for the bell.');
  audio.advance(5.2); // Seven remaining seconds at one word per second.
  assert.equal(highlighted(reply).textContent, 'A curtain falls quietly.');
  button.click();
  await tick();
});

test('when the keyboard leaves room for one line, a wrapped phrase follows the spoken line', async t => {
  const {audio, opening, stream, button} = await listening(t, {reply:0});
  stream.clientHeight = 20;
  const phrase = highlighted(opening);
  phrase.getBoundingClientRect = () => ({top:0, height:60, bottom:60});
  phrase.getClientRects = () => [0, 20, 40].map(top => ({
    top:top - stream.scrollTop, bottom:top + 20 - stream.scrollTop, height:20,
  }));
  audio.advance(2.5, 9);
  assert.equal(highlighted(opening), phrase);
  assert.equal(stream.scrollTop, 40);
  button.click();
  await tick();
});

for (const reason of ['stop', 'error', 'new turn', 'disabling autoplay']) {
  test('the opening releases scrolling and highlighting on ' + reason, async t => {
    const {audio, button, opening, stream, follow, controls} = await listening(t, {reply:0});
    audio.advance(9, 10);
    assert.equal(highlighted(opening).textContent, 'The boat returns.');
    stream.scrollTop = 50;
    stream.dispatchEvent(new Event('scroll'));
    assert.ok(!follow.hidden);
    if (reason === 'stop') button.click();
    else if (reason === 'error') audio.dispatchEvent(new Event('error'));
    else if (reason === 'new turn') controls.view(start);
    else {
      const checkbox = speechCheckbox(controls);
      checkbox.checked = false;
      checkbox.dispatchEvent(new Event('change'));
    }
    await tick();
    assert.ok(follow.hidden);
    assert.equal(highlighted(opening), undefined);
    assert.equal(stream.scrollTop, 50);
  });
}

for (const index of [0,1]) {
  test('desktop follows ' + (index ? 'the reply' : 'the opening') + ' only when the phrase leaves the transcript', async t => {
    const {audio, button, opening, reply, stream, follow, body} = await listening(t, {reply:index}, false);
    const line = index ? reply : opening;
    const first = highlighted(line);
    assert.ok(first);
    const [,second,last] = line.children.filter(node => node.nodeName === 'SPAN');
    second.offset = 60;
    last.offset = 180;
    audio.advance(4,10);
    assert.equal(highlighted(line),second);
    assert.equal(stream.scrollTop,0);
    audio.advance(7,10);
    assert.equal(highlighted(line),last);
    assert.equal(stream.scrollTop,160);
    stream.dispatchEvent(new Event('scroll'));
    assert.ok(follow.hidden);
    stream.scrollTop = 50;
    audio.advance(7.5,10); // A playback tick can beat the scroll event.
    assert.equal(stream.scrollTop,50);
    stream.dispatchEvent(new Event('scroll'));
    body.classList.add('mobile-game');
    window.dispatchEvent(new Event('resize'));
    audio.advance(8,10);
    assert.ok(!follow.hidden);
    assert.equal(stream.scrollTop,50);
    follow.click();
    assert.ok(follow.hidden);
    assert.equal(stream.scrollTop,160);
    body.classList.remove('mobile-game');
    stream.clientHeight = 35;
    window.dispatchEvent(new Event('resize'));
    assert.equal(stream.scrollTop,175);
    audio.advance(9,10);
    assert.equal(highlighted(line),last);
    button.click();
    await tick();
    assert.equal(highlighted(line),undefined);
  });
}

test('a phone keyboard can cover part of a single-column page without resizing the document', async t => {
  const {button, opening, stream} = await listening(t, {reply:0}, false);
  const page = document.scrollingElement = {clientHeight:800, scrollTop:0};
  stream.overflowY = 'visible';
  highlighted(opening).getBoundingClientRect = () => ({
    top:560 - page.scrollTop, bottom:580 - page.scrollTop, height:20,
  });
  window.dispatchEvent(new Event('resize'));
  assert.equal(page.scrollTop,0);
  const viewport = Object.assign(window.visualViewport, {scale:1, height:410, offsetTop:40});
  viewport.dispatchEvent(new Event('resize'));
  assert.equal(page.scrollTop,390);
  button.click();
  await tick();
  page.scrollTop = 0;
  viewport.dispatchEvent(new Event('resize'));
  assert.equal(page.scrollTop,0);
});

test('single-column narration scrolls the page below its sticky header and yields to the reader', async t => {
  const {audio, button, opening, stream, follow} = await listening(t, {reply:0}, false);
  const page = document.scrollingElement = {clientHeight:160, scrollTop:0};
  stream.overflowY = 'visible';
  const find = document.querySelector;
  document.querySelector = name => name === '.master-bar' ? {offsetHeight:50} : find(name);
  const phrases = opening.children.filter(node => node.nodeName === 'SPAN');
  for (const [index,span] of phrases.entries()) {
    span.getBoundingClientRect = () => {
      const top = 60 + 160 * index - page.scrollTop;
      return {top, bottom:top + 20, height:20};
    };
  }
  window.dispatchEvent(new Event('resize'));
  assert.equal(page.scrollTop,0);
  audio.advance(4,10);
  assert.equal(page.scrollTop,140);
  assert.equal(stream.scrollTop,0);
  window.dispatchEvent(new Event('scroll'));
  assert.ok(follow.hidden);
  page.scrollTop = 50;
  window.dispatchEvent(new Event('scroll'));
  audio.advance(8,10);
  assert.equal(page.scrollTop,50);
  follow.click();
  assert.equal(page.scrollTop,300);
  button.click();
  await tick();
  page.scrollTop = 0;
  window.dispatchEvent(new Event('scroll'));
  window.dispatchEvent(new Event('resize'));
  assert.equal(page.scrollTop,0);
  assert.ok(follow.hidden);
});

for (const [label, target, mobile] of [['desktop handout', {image:'map.webp'}, false], ['mobile handout', {image:'map.webp'}, true]]) {
  test(label + ' audio leaves the transcript alone', async t => {
    const {audio, button, opening, reply, stream, follow} = await listening(t, target, mobile);
    assert.equal(button.title, 'Stop reading');
    stream.scrollTop = 50;
    stream.dispatchEvent(new Event('scroll'));
    audio.advance(7, 10);
    assert.ok(follow.hidden);
    assert.equal(highlighted(opening), undefined);
    assert.equal(highlighted(reply), undefined);
    assert.equal(stream.scrollTop, 50);
    button.click();
    await tick();
  });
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
  const done = queue.start('rev', [{reply:0}]);
  input.close();
  await tick();
  assert.ok(queue.active().resume);
  queue.toggle('rev', {reply:0});
  await tick();
  clips[0].dispatchEvent(new Event('ended'));
  await done;
  assert.equal(requests.length, 1);
  assert.deepEqual(events, ['play','pause','revoke']);
});

for (const stream of [true,false]) test('an interrupted reading checks its limit without repeating the target, streaming='+stream, async t => {
  const {input,events,requests} = fakePlayer(t,{stream});
  const original = globalThis.fetch;
  const checks = [];
  globalThis.fetch = async (url,options) => {
    const payload = JSON.parse(options.body);
    if (payload.check) {
      checks.push(payload);
      return new Response(null,{status:429});
    }
    const result = await original(url,options);
    result.headers.set('X-Narration-Id','this-reading');
    return result;
  };
  t.after(()=>{globalThis.fetch=original;});
  const notices = [];
  const queue = speechQueue((_, message) => notices.push(message));
  const done = queue.start('rev', [{reply:2}]);
  input.enqueue(Uint8Array.of(12));
  await tick();
  if (stream) assert.deepEqual(events, ['play',12]);
  input.error(new TypeError('connection closed'));
  await done;
  assert.equal(requests.length,1);
  assert.deepEqual(checks,[{action:'speak',revision:'rev',check:'this-reading'}]);
  assert.equal(notices.at(-1),'Voice limit reached.');
  assert.equal(queue.active(),null);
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

test('manual Play respects Narration/SFX and explains the mute at the affected button', async t => {
  const {controls, buttons, values} = fakeControls(t);
  const {requests, input} = fakePlayer(t);
  controls.view(start);
  const box = speechCheckbox(controls);
  box.checked = false;
  box.dispatchEvent(new Event('change'));
  controls.attach(buttons, {reply:0}, 'opening');
  const play = buttons.children[0];
  play.click();
  assert.equal(requests.length, 0);
  assert.match(buttons.textContent, /Turn on Narration\/SFX/);
  const key = 'thinking-audio-narration';
  values.set(key,'on');
  window.dispatchEvent(Object.assign(new Event('storage'),{key}));
  assert.equal(box.checked,true);
  assert.equal(buttons.textContent, '');
  play.click();
  input.close();
  await tick();
  assert.equal(requests.length, 1);
  play.click();
});

test('manual Play skips an intro without a second reading when it finishes', async t => {
  const {controls, buttons} = fakeControls(t);
  const {requests, input} = fakePlayer(t);
  const intro = Promise.withResolvers();
  controls.view(start);
  controls.attach(buttons, {reply:0}, 'opening');
  controls.autoplay('start',null,start,() => intro.promise);
  const play = buttons.children[0];
  assert.equal(play.title,'Play opening');
  assert.equal(requests.length,0);
  play.click();
  input.close();
  intro.resolve();
  await tick();
  assert.equal(requests.length,1);
  assert.equal(play.title,'Stop opening');
  play.click();
});

test('stalled narration releases Stop and offers Play beside the affected reading', async t => {
  const {controls, buttons} = fakeControls(t);
  t.mock.timers.enable({apis:['setTimeout']});
  const signals = [];
  t.mock.method(globalThis, 'fetch', (_, {signal}) => new Promise((_, reject) => {
    signals.push(signal);
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  controls.view(start);
  controls.attach(buttons, {reply:0}, 'opening');
  const play = buttons.children[0];
  play.click();
  assert.equal(play.title, 'Stop opening');
  t.mock.timers.tick(30_000);
  await tick();
  assert.ok(signals[0].aborted);
  assert.equal(play.title, 'Play opening');
  assert.match(buttons.textContent, /Narration is unavailable/);
  play.click();
  assert.equal(buttons.textContent, '');
  assert.equal(signals.length, 2);
  play.click();
  t.mock.timers.tick(40_000);
  await tick();
  assert.equal(buttons.textContent, '');
});

test('only a stalled playhead times out during a long reading', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {audio, button, buttons, opening} = await listening(t, {reply:0});
  for (const time of [20,40,60]) {
    t.mock.timers.tick(20_000);
    audio.advance(time, 120);
    assert.equal(button.title, 'Stop reading');
  }
  for (let i=0; i<3; i++) {
    t.mock.timers.tick(10_000);
    audio.advance(60, 120);
  }
  await tick();
  assert.equal(button.title, 'Play reading');
  assert.equal(highlighted(opening), undefined);
  assert.match(buttons.textContent, /Narration is unavailable/);
});

test('a browser waiting for permission keeps the same clip until Play', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {input, requests, clips} = fakePlayer(t, {blocked:true});
  const queue = speechQueue(() => {});
  const done = queue.start('rev', [{reply:0}]);
  input.close();
  await tick();
  t.mock.timers.tick(60_000);
  assert.ok(queue.active().resume);
  queue.toggle('rev', {reply:0});
  await tick();
  clips[0].dispatchEvent(new Event('ended'));
  await done;
  assert.equal(requests.length, 1);
});
