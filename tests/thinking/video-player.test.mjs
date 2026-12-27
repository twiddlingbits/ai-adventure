import assert from 'node:assert/strict';
import {test} from 'node:test';
import {illustrationPlayer,itemSlots,replayPosition} from '../../player/thinking/video.mjs';

// Exercise the real controller with independent visibility, decoding and play
// events. No media, clock, saved journey or network is needed for these tests.
function setup(t, {supported = true, replayLocation} = {}) {
  const requests = [], observed = new Set(), buttons = [];
  let intersect, modalChanged, dialogOpen = false;
  class Node extends EventTarget {
    children = [];
    isConnected = true;
    style = {setProperty:(name, value) => { this.style[name] = value; }};
    classList = {
      toggle:(name, value) => { this[name] = value; },
      contains:name => !!this[name],
    };
    setAttribute(name, value) { this[name] = value; }
    append(...nodes) { this.children.push(...nodes); }
    prepend(node) { this.children.unshift(node); }
    before(node) { this.placeholder = node; }
    replaceWith(node) { assert.equal(node.placeholder, this); }
    querySelector() { return this.children[0].children[0]; }
    fire(name) { this.dispatchEvent(new Event(name)); }
  }
  class Movie extends Node {
    paused = true;
    duration = 8;
    seeks = [];
    plays = 0;
    get currentTime() { return this.time ?? 0; }
    set currentTime(seconds) { this.time = seconds; this.seeks.push(seconds); }
    get ended() { return this.currentTime === this.duration; }
    end() { this.time = this.duration; this.pause(); this.fire('ended'); }
    canPlayType(type) { assert.match(type, /webm.*vp9/); return supported ? 'probably' : ''; }
    set src(value) { requests.push(value); }
    async play() {
      this.plays++;
      if (this.blocked) throw new DOMException('Gesture required', 'NotAllowedError');
      this.paused = false;
    }
    pause() { this.paused = true; }
    removeAttribute(name) { assert.equal(name, 'src'); }
    load() { this.released = true; }
  }
  const doc = Object.assign(new Node(), {
    createElement(tag) {
      const node = tag === 'video' ? new Movie() : new Node();
      if (tag === 'button') buttons.push(node);
      return node;
    },
    createElementNS:() => new Node(),
    querySelectorAll:() => [],
    querySelector:() => dialogOpen,
  });
  for (const [name, value] of Object.entries({
    document:doc,
    IntersectionObserver:class {
      constructor(callback) { intersect = callback; }
      observe(node) { observed.add(node); }
      unobserve(node) { observed.delete(node); }
    },
    MutationObserver:class { constructor(callback) { modalChanged = callback; } },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const media = illustrationPlayer(replayLocation);
  function place(url = '/room.webm', slot = 'room', loopStart, kind = 'location-picture') {
    const picture = new Node(), button = new Node();
    picture.classList.toggle(kind, true);
    picture.append(button);
    media.mount(slot, url, picture, button, undefined, loopStart);
    const [label, retry] = picture.children[1].children;
    return {picture, button, video:button.children[0], label, retry, replay:picture.children[2]};
  }
  const visible = (target, isIntersecting = true) => intersect([{target, isIntersecting}]);
  const modal = open => { dialogOpen = open; modalChanged(); };
  return {media, place, visible, requests, observed, doc, modal, buttons};
}

test('one-shot and tail intros release narration once, whole loops and stills never wait', async t => {
  const {place, visible, media} = setup(t);
  const signal = new AbortController().signal;
  assert.equal(media.intro(null), undefined);
  assert.equal(media.intro(place('/loop.webm', 'location-picture', 0).video), undefined);
  for (const loop of [undefined, 3]) {
    const {video, replay} = place('/view-' + loop + '.webm', 'location-picture', loop);
    let readings = 0;
    const ready = media.intro(video)(signal).then(() => readings++);
    visible(video);
    video.fire('loadeddata');
    const cue = (loop ?? video.duration) - 1;
    video.currentTime = cue - 0.01;
    video.fire('timeupdate');
    await Promise.resolve();
    assert.equal(readings, 0);
    video.currentTime = cue;
    video.fire('timeupdate');
    await Promise.resolve();
    assert.equal(readings, 1);
    assert.equal(replay.hidden, true);
    if (loop) {
      video.currentTime = loop;
      video.fire('timeupdate');
    } else video.end();
    assert.equal(replay.hidden, false);
    await Promise.resolve();
    assert.equal(readings, 1);
    await ready;
    replay.fire('click');
    video.end();
    await Promise.resolve();
    assert.equal(readings, 1);
  }
});

test('a short introduction needs playback progress and a covered cue waits for the menu', async t => {
  const {media, place, visible, modal} = setup(t);
  const {video} = place();
  video.duration = 0.7;
  visible(video);
  let readings = 0;
  media.intro(video)(new AbortController().signal).then(() => readings++);
  video.fire('loadeddata');
  await Promise.resolve();
  assert.equal(readings, 0);
  modal(true);
  video.currentTime = 0.2;
  video.fire('timeupdate');
  await Promise.resolve();
  assert.equal(readings, 0);
  modal(false);
  await Promise.resolve();
  assert.equal(readings, 1);
});

test('intro timeout measures lack of progress, including when downloads never start', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {media, place, visible} = setup(t);
  const {video} = place();
  let reads = 0;
  media.intro(video)(new AbortController().signal).then(() => reads++);
  visible(video);
  for (const time of [1,2,3]) {
    t.mock.timers.tick(3000);
    video.currentTime = time;
    video.fire('timeupdate');
    await Promise.resolve();
    assert.equal(reads, 0);
  }
  t.mock.timers.tick(4000);
  await Promise.resolve();
  assert.equal(reads, 1);
});

test('menu and tab pauses suspend the intro watchdog so the user can mute before speech starts', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {media, place, visible, modal, doc} = setup(t);
  const {video} = place();
  let reads = 0;
  media.intro(video)(new AbortController().signal).then(() => reads++);
  visible(video);
  video.fire('loadeddata');
  for (const cover of [modal, value => { doc.hidden = value; doc.fire('visibilitychange'); }]) {
    cover(true);
    assert.ok(video.paused);
    t.mock.timers.tick(10_000);
    await Promise.resolve();
    assert.equal(reads, 0);
    cover(false);
    assert.ok(!video.paused);
  }
  video.end();
  await Promise.resolve();
  assert.equal(reads, 1);
});

test('a queued last frame or load error under the menu waits until it closes', async t => {
  const {media, place, visible, modal} = setup(t);
  for (const event of ['error','timeupdate']) {
    const {video} = place('/' + event, 'location-picture', 3);
    visible(video);
    video.fire('loadeddata');
    let reads = 0;
    media.intro(video)(new AbortController().signal).then(() => reads++);
    modal(true);
    video.currentTime = 3;
    video.fire(event);
    await Promise.resolve();
    assert.equal(reads,0);
    modal(false);
    await Promise.resolve();
    assert.equal(reads,1);
  }
});

test('failed, blocked or offscreen video releases the intro without waiting for its duration', async t => {
  const {media, place, visible} = setup(t);
  for (const reason of ['error','blocked','hidden']) {
    const {video} = place('/' + reason);
    const ready = media.intro(video)(new AbortController().signal);
    video.blocked = reason === 'blocked';
    visible(video);
    if (reason === 'error') video.fire('error');
    if (reason === 'hidden') visible(video, false);
    assert.equal(await Promise.race([ready, new Promise(resolve => setImmediate(resolve, 'late'))]), undefined);
  }
});

test('explicit Replay can repeat only a location effect, including in the enlarged view', t => {
  const sounds = [];
  const {place, visible, media, doc} = setup(t, {replayLocation:url => sounds.push(url)});
  for (const slot of ['handout', 'tile0', 'location-picture']) {
    const {video,replay,picture} = place('/room.webm',slot,3);
    visible(video);
    video.fire('loadeddata');
    video.end();
    video.end();
    assert.deepEqual(sounds, []);
    const restore = media.enlarge(picture,doc.createElement('div'));
    replay.fire('click');
    restore();
  }
  assert.deepEqual(sounds, ['/room.webm']);
});

test('Replay avoids doors and objects on the current illustration', () => {
  const frame = {left:10, top:60, width:300, height:169, right:310, bottom:229};
  const door = (x,y) => ({left:x-22, top:y-22, right:x+22, bottom:y+22});
  const doors = [door(280,202), door(280,87), door(40,202), door(40,87)];
  assert.equal(replayPosition(frame, []), 'bottom-right');
  assert.equal(replayPosition(frame, doors.slice(0,1)), 'top-right');
  assert.equal(replayPosition(frame, doors.slice(0,2)), 'bottom-left');
  assert.equal(replayPosition(frame, doors), 'bottom-center');
  assert.equal(replayPosition(frame, [...doors, door(160,202), door(160,87)]), 'aside');
  assert.equal(replayPosition(frame, [frame]), 'aside');
});

test('Replay is available only on a settled one-shot and reuses the same video in both views', t => {
  const {media, place, visible, requests, modal, doc} = setup(t);
  const {picture, video, replay} = place('/once.webm', 'room');
  assert.equal(replay.type, 'button');
  assert.equal(replay['aria-label'], 'Replay video');
  assert.ok(replay.hidden);
  visible(video);
  video.fire('loadeddata');
  assert.ok(replay.hidden);
  const end = () => {
    video.end();
    assert.equal(replay.hidden, false);
  };
  end();
  const view = doc.createElement('div');
  const restore = media.enlarge(picture, view);
  modal(true);
  assert.equal(view.children.at(-1), replay);
  assert.ok(video.paused);
  replay.fire('click');
  assert.ok(replay.hidden && !video.paused);
  assert.equal(video.currentTime, 0);
  video.currentTime = 2;
  restore(); modal(false);
  assert.equal(picture.children.at(-1), replay);
  assert.equal(video.currentTime, 2);
  end();
  replay.fire('click');
  assert.equal(video.currentTime, 0);
  assert.equal(video.paused, false);
  end();
  assert.deepEqual(requests, ['/once.webm']);
});

test('blocked autoplay still allows one explicit replay, never a loop', async t => {
  const {place, visible, requests} = setup(t);
  const {video, replay} = place('/once.webm', 'room');
  video.blocked = true;
  visible(video);
  await Promise.resolve();
  video.duration = 6;
  video.fire('loadedmetadata');
  video.fire('loadeddata');
  assert.ok(!replay.hidden && video.paused && video.currentTime > 5.9);
  replay.fire('click');
  await Promise.resolve();
  assert.ok(!replay.hidden && video.paused && video.currentTime > 5.9);
  video.blocked = false;
  replay.fire('click');
  assert.ok(replay.hidden && !video.paused && !video.loop);
  assert.equal(video.currentTime, 0);
  video.fire('error');
  assert.ok(replay.hidden);
  assert.equal(requests.length, 1);
});

test('a completed location stays on its final frame through redraw, modal and visibility changes until departure', t=>{
  const {place,visible,modal,doc,requests,media} = setup(t);
  const mount = () => place('/once.webm','room');
  const {video} = mount();
  visible(video);
  assert.equal(video.loop,false);
  assert.equal(video.paused,false);
  video.duration = 5;
  video.end();
  modal(true); modal(false);
  doc.hidden = true; doc.fire('visibilitychange');
  doc.hidden = false; doc.fire('visibilitychange');
  assert.equal(mount().video,video);
  visible(video,false); visible(video);
  assert.equal(video.paused,true);
  assert.equal(video.currentTime,5);
  assert.equal(requests.length,1);
  video.isConnected=false;
  media.discard();
  const next = mount();
  assert.notEqual(next.video,video);
  visible(next.video);
  assert.equal(next.video.paused,false);
});

test('turning around preserves a single-play front until the player leaves', t => {
  const {media, place, visible, requests} = setup(t);
  const front = () => place('/front.webm', 'room');
  const {video} = front();
  visible(video);
  video.duration = 4;
  video.end();
  media.retainFront('/front.webm');
  video.isConnected = false;
  media.discard();
  assert.equal(video.paused, true);
  media.retainFront(null);
  const backToFront = front();
  assert.equal(backToFront.video, video);
  video.isConnected = true;
  visible(video);
  assert.equal(video.paused, true);
  assert.equal(video.currentTime, 4);
  assert.deepEqual(requests, ['/front.webm']);
  video.isConnected = false;
  media.discard();
  assert.ok(video.released);
  assert.notEqual(front().video, video);
});

test('Replay appears as soon as the intro finishes, without seeking or restarting', t => {
  const {place,visible} = setup(t);
  const {video,replay} = place('/fall.webm', 'room', 2.75);
  visible(video);
  video.fire('loadeddata');
  const tick = time => { video.time = time; video.fire('timeupdate'); };
  tick(2.74);
  assert.ok(replay.hidden);
  tick(2.75);
  tick(3);
  assert.ok(!replay.hidden && !video.paused);
  assert.deepEqual(video.seeks, []);
  replay.fire('click');
  assert.equal(video.currentTime, 0);
  video.seeking = true;
  tick(3); // delayed update while returning to the beginning
  assert.ok(replay.hidden);
  video.seeking = false;
  tick(0);
  tick(1);
  assert.ok(replay.hidden);
  tick(2.9);
  assert.ok(!replay.hidden && !video.paused);
  assert.deepEqual(video.seeks, [0]);
  assert.equal(video.plays, 1);
});

test('positive loopStart plays the intro once, repeats the tail, and can replay from zero', t => {
  const {place,visible,media,doc,modal,requests} = setup(t);
  const front = () => place('/dragon.webm', 'room', 3.25);
  const {video,picture,replay} = front();
  visible(video);
  video.fire('loadeddata');
  assert.ok(!video.loop && !video.paused && replay.hidden);
  assert.deepEqual(video.seeks, []);
  for (let i = 0; i < 3; i++) {
    video.end();
    assert.equal(video.currentTime, 3.25);
    assert.ok(!video.paused && !replay.hidden);
  }
  const restore = media.enlarge(picture, doc.createElement('div'));
  modal(true);
  replay.fire('click');
  video.fire('ended'); // stale event from the previous run
  assert.ok(replay.hidden && !video.paused);
  assert.equal(video.currentTime, 0);
  video.end();
  restore(); modal(false);
  assert.ok(!replay.hidden && !video.paused);
  media.retainFront('/dragon.webm');
  video.isConnected = false;
  media.discard();
  assert.ok(video.paused);
  assert.equal(front().video, video);
  video.isConnected = true;
  visible(video);
  assert.ok(!video.paused && !replay.hidden);
  assert.deepEqual(video.seeks, [3.25, 3.25, 3.25, 0, 3.25]);
  assert.deepEqual(requests, ['/dragon.webm']);
});

test('a delayed seek can clear ended after the event, with only one restart', t => {
  const {place,visible} = setup(t);
  const {video} = place('/door.webm', 'room', 2);
  visible(video);
  Object.defineProperty(video, 'ended', {value:true, writable:true});
  video.end();
  video.seeking = true;
  video.fire('ended');
  assert.ok(video.paused);
  assert.deepEqual(video.seeks, [2]);
  video.ended = video.seeking = false;
  video.fire('seeked');
  assert.ok(!video.paused);
  assert.equal(video.plays, 2);
});

test('a queued tail waits for visibility, uncovered view and a live clip', t => {
  const {place,visible,modal,doc,media} = setup(t);
  const {video} = place('/door.webm', 'room', 1.5);
  visible(video);
  modal(true);
  video.end();
  doc.hidden = true; doc.fire('visibilitychange');
  modal(false);
  visible(video,false);
  doc.hidden = false; doc.fire('visibilitychange');
  assert.ok(video.paused);
  assert.deepEqual(video.seeks, []);
  visible(video);
  assert.ok(!video.paused);
  assert.deepEqual(video.seeks, [1.5]);
  video.isConnected = false;
  media.discard();
  video.end();
  visible(video);
  assert.ok(video.released && video.paused);
  assert.deepEqual(video.seeks, [1.5]);
  assert.equal(video.plays, 2);
});

test('a blocked tail settles once until Replay, and a stale failure cannot stop Replay', async t => {
  const {place,visible,modal} = setup(t);
  const {video,replay} = place('/door.webm', 'room', 1);
  visible(video);
  video.fire('loadeddata');
  video.blocked = true;
  video.end();
  await Promise.resolve();
  modal(true); modal(false);
  video.fire('ended');
  assert.ok(!replay.hidden && video.paused && video.currentTime > 7.99);
  assert.equal(video.plays, 2);
  assert.equal(video.seeks.length, 2);
  video.blocked = false;
  replay.fire('click');
  video.blocked = true;
  video.end();
  video.blocked = false;
  replay.fire('click');
  await Promise.resolve();
  assert.ok(replay.hidden && !video.paused);
  assert.equal(video.currentTime, 0);
});

test('an out-of-range tail holds the last frame without seeking or restarting', t => {
  const {place,visible} = setup(t);
  for (const offset of [8, 9, -1, '2', true, Infinity, NaN]) {
    const {video,replay} = place('/stale.webm', String(offset), offset);
    visible(video);
    video.fire('loadeddata');
    video.time = video.duration;
    video.fire('timeupdate');
    assert.ok(replay.hidden);
    video.end();
    visible(video,false); visible(video);
    assert.ok(video.paused && !replay.hidden);
    assert.deepEqual(video.seeks, []);
    assert.equal(video.plays, 1);
  }
});

test('object and handout controls stay clear, with Replay available when enlarged', t => {
  const {place,visible,media,doc} = setup(t);
  for (const kind of ['item-picture','handout-picture']) {
    const {picture,video,replay} = place('/clip.webm',kind,2,kind);
    visible(video);
    video.fire('loadeddata');
    video.end();
    assert.ok(!video.paused && replay.hidden);
    const restore = media.enlarge(picture, doc.createElement('div'));
    assert.ok(!replay.hidden);
    replay.fire('click');
    assert.equal(video.currentTime, 0);
    video.end();
    restore();
    assert.ok(replay.hidden && !video.paused);
  }
});

test('taking another item preserves the animated tile while duplicate files keep separate players',t=>{
  const {place,visible,requests} = setup(t);
  const before = itemSlots();
  before('key.webp');
  const first = place('/glow.webm',before('glow.webm'));
  visible(first.video);
  first.video.currentTime = 2;
  const after = itemSlots();
  const next = place('/glow.webm',after('glow.webm'));
  visible(next.video);
  assert.equal(next.video,first.video);
  assert.equal(next.video.paused,false);
  assert.equal(next.video.currentTime,2);
  assert.deepEqual(requests,['/glow.webm']);
  assert.notEqual(place('/glow.webm',after('glow.webm')).video,first.video);
});

test('hidden tabs and modal backdrops wait to load stills, but a visible dialog can request one',t=>{
  const {media,visible,modal,doc,requests} = setup(t);
  const still = {isConnected:true};
  doc.hidden = true;
  media.defer(still,()=>requests.push('scene'));
  visible(still);
  modal(true);
  doc.hidden = false;
  doc.fire('visibilitychange');
  assert.deepEqual(requests,[]);
  const detail = {isConnected:true,closest:()=>true};
  media.defer(detail,()=>requests.push('detail'));
  visible(detail);
  assert.deepEqual(requests,['detail']);
  modal(false);
  assert.deepEqual(requests,['detail','scene']);
});

test('no hidden requests, including stills and handouts, and no new source on redraw', t => {
  const {media, place, visible, requests, observed, modal, doc} = setup(t);
  const {video, picture} = place('/room.webm', 'room', 0);
  const handout = place('/page.webm', 'turn1').video;
  const still = {isConnected:true};
  media.defer(still, () => requests.push('/key.webp'));
  visible(handout, false);
  visible(still, false);
  assert.deepEqual(requests, []);
  visible(video);
  assert.equal(video.paused, false);
  assert.ok(video.muted && video.loop && video.playsInline);
  assert.equal(picture.loaded, false);
  video.videoWidth = 640;
  video.videoHeight = 320;
  video.fire('loadedmetadata');
  assert.equal(picture.style['--ratio'], '2');
  assert.equal(picture.loaded, false);
  video.fire('loadeddata');
  assert.equal(picture.loaded, true);
  video.currentTime = 4;
  const next = place('/room.webm', 'room', 0);
  assert.equal(next.video, video);
  assert.equal(next.video.currentTime, 4);
  assert.equal(next.picture.loaded, true);
  visible(video, false);
  assert.equal(video.paused, true);
  visible(video);
  assert.equal(video.paused, false);
  modal(true);
  assert.equal(video.paused, true);
  modal(false);
  assert.equal(video.paused, false);
  doc.hidden = true;
  doc.fire('visibilitychange');
  assert.equal(video.paused, true);
  doc.hidden = false;
  doc.fire('visibilitychange');
  assert.equal(video.paused, false);
  visible(still);
  visible(still);
  assert.deepEqual(requests, ['/room.webm', '/key.webp']);
  handout.isConnected = video.isConnected = false;
  media.discard();
  assert.ok(video.released && video.paused && !observed.size);
});

test('zero uses native looping without manual playback controls or seeks', t => {
  const {place, visible, requests, buttons} = setup(t);
  const {video, retry} = place('/native.webm', 'room', 0);
  visible(video);
  video.end();
  assert.ok(!video.controls && video.loop);
  assert.deepEqual(video.seeks, []);
  assert.deepEqual(buttons, [retry]);
  assert.equal(requests.length, 1);
});

test('a blocked loop remains a still through redraw without retrying or obscuring the picture', async t => {
  const {place, visible, requests} = setup(t);
  const {video, picture, button, retry} = place('/room.webm', 'room', 0);
  video.blocked = true;
  visible(video);
  await Promise.resolve();
  video.fire('loadeddata');
  assert.ok(picture.loaded && !button.hidden && retry.hidden);
  video.blocked = false;
  visible(place('/room.webm', 'room', 0).video);
  assert.equal(video.paused, true);
  assert.equal(requests.length, 1);
});

test('unsupported VP9 keeps text routes available, without requesting the movie or a fallback', t => {
  const {place, visible, requests} = setup(t, {supported:false});
  const {video, picture, label, retry} = place();
  visible(video);
  assert.equal(label.textContent, 'This browser can’t play this illustration.');
  assert.equal(picture.loaded, false);
  assert.ok(retry.hidden && video.paused);
  assert.deepEqual(requests, []);
});

test('a failed video loses its targets and only a deliberate retry downloads again', t => {
  const {place, visible, requests} = setup(t);
  const {video, picture, retry, label} = place();
  visible(video);
  video.fire('loadeddata');
  // An HTTP error can arrive as MEDIA_ERR_SRC_NOT_SUPPORTED in Chromium.
  video.error = {code:4};
  video.fire('error');
  assert.equal(picture.loaded, false);
  assert.equal(label.textContent, 'Illustration unavailable.');
  assert.equal(retry.hidden, false);
  visible(video, false);
  visible(place().video);
  assert.equal(requests.length, 1);
  retry.fire('click');
  assert.equal(requests.length, 2);
  assert.equal(retry.hidden, true);
  assert.equal(place('/reverse.webm').picture.loaded, false);
  assert.deepEqual(requests, ['/room.webm','/room.webm']);
});
