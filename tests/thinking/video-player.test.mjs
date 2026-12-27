import assert from 'node:assert/strict';
import {test} from 'node:test';
import {illustrationPlayer,itemSlots,replayPosition} from '../../player/thinking/video.mjs';

// Exercise the real controller with independent visibility, decoding and play
// events. No media, clock, saved journey or network is needed for these tests.
function setup(t, {supported = true, reduce = false} = {}) {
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
    canPlayType(type) { assert.match(type, /webm.*vp9/); return supported ? 'probably' : ''; }
    set src(value) { requests.push(value); }
    async play() {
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
  const motion = Object.assign(new Node(), {matches:reduce});
  for (const [name, value] of Object.entries({
    document:doc, matchMedia:() => motion,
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
  const media = illustrationPlayer();
  function place(url = '/room.webm', slot = 'room', loop = true) {
    const picture = new Node(), button = new Node();
    picture.append(button);
    media.mount(slot, url, picture, button, undefined, loop);
    const [label, retry] = picture.children[1].children;
    return {picture, button, video:button.children[0], label, retry, replay:picture.children[2]};
  }
  const visible = (target, isIntersecting = true) => intersect([{target, isIntersecting}]);
  const modal = open => { dialogOpen = open; modalChanged(); };
  return {media, place, visible, requests, observed, doc, motion, modal, buttons};
}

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
  const {picture, video, replay} = place('/once.webm', 'room', false);
  assert.equal(replay.type, 'button');
  assert.equal(replay['aria-label'], 'Replay video');
  assert.ok(replay.hidden);
  visible(video);
  video.fire('loadeddata');
  assert.ok(replay.hidden);
  const end = () => {
    video.currentTime = 8;
    video.pause();
    video.fire('ended');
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

test('reduced motion or blocked autoplay still allows one explicit replay, never a loop', async t => {
  const {place, visible, requests} = setup(t, {reduce:true});
  const {video, replay} = place('/once.webm', 'room', false);
  visible(video);
  video.duration = 6;
  video.fire('loadedmetadata');
  video.fire('loadeddata');
  assert.ok(!replay.hidden && video.paused && video.currentTime > 5.9);
  video.blocked = true;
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
  const {place,visible,modal,doc,motion,requests,media} = setup(t);
  const mount = () => place('/once.webm','room',false);
  const {video} = mount();
  visible(video);
  assert.equal(video.loop,false);
  assert.equal(video.paused,false);
  video.duration = 5;
  video.currentTime = 5;
  video.pause();
  video.fire('ended');
  modal(true); modal(false);
  doc.hidden = true; doc.fire('visibilitychange');
  doc.hidden = false; doc.fire('visibilitychange');
  motion.matches=true; motion.fire('change');
  motion.matches=false; motion.fire('change');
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
  const front = () => place('/front.webm', 'room', false);
  const {video} = front();
  visible(video);
  video.currentTime = 4;
  video.fire('ended');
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

test('reduced motion and a refused autoplay show the settled pose of a single-play view', async t=>{
  const {place,visible,motion} = setup(t,{reduce:true});
  const {video} = place('/door.webm','room',false);
  visible(video);
  video.duration = 3;
  video.fire('loadedmetadata');
  assert.equal(video.paused,true);
  assert.ok(video.currentTime > 2.99);
  motion.matches=false; motion.fire('change');
  assert.equal(video.paused,true);
  assert.ok(video.currentTime > 2.99);
  const next=place('/arrive.webm','room',false);
  next.video.blocked=true;
  visible(next.video);
  await Promise.resolve();
  next.video.duration=4;
  next.video.fire('loadedmetadata');
  assert.ok(next.video.currentTime > 3.99);
  assert.equal(next.video.paused,true);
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
  const {video, picture} = place();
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
  const next = place();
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

test('loops follow the system motion preference across moves without manual playback controls', t => {
  const {place, visible, motion, requests, buttons} = setup(t, {reduce:true});
  const {video, retry} = place();
  visible(video);
  assert.equal(video.paused, true);
  assert.ok(!video.controls);
  visible(place().video);
  assert.equal(video.paused, true);
  motion.matches = false;
  motion.fire('change');
  assert.equal(video.paused, false);
  motion.matches = true;
  motion.fire('change');
  assert.equal(video.paused, true);
  assert.deepEqual(buttons, [retry], 'The only video button is for load errors');
  assert.equal(requests.length, 1);
});

test('a blocked loop remains a still through redraw without retrying or obscuring the picture', async t => {
  const {place, visible, requests} = setup(t);
  const {video, picture, button, retry} = place();
  video.blocked = true;
  visible(video);
  await Promise.resolve();
  video.fire('loadeddata');
  assert.ok(picture.loaded && !button.hidden && retry.hidden);
  video.blocked = false;
  visible(place().video);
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
