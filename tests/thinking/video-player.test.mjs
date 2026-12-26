import assert from 'node:assert/strict';
import {test} from 'node:test';
import {illustrationPlayer} from '../../player/thinking/video.mjs';

// Exercise the real controller with independent visibility, decoding and play
// events. No media, clock, saved journey or network is needed for these tests.
function setup(t, {supported = true, reduce = false} = {}) {
  const requests = [], observed = new Set();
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
    createElement:tag => tag === 'video' ? new Movie() : new Node(),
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
  function place(url = '/room.webm', slot = 'room') {
    const picture = new Node(), button = new Node();
    picture.append(button);
    const toggle = media.mount(slot, url, picture, button);
    const [label, retry] = picture.children[1].children;
    return {picture, button, video:button.children[0], toggle, label, retry};
  }
  const visible = (target, isIntersecting = true) => intersect([{target, isIntersecting}]);
  const modal = open => { dialogOpen = open; modalChanged(); };
  return {media, place, visible, requests, observed, doc, motion, modal};
}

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

test('reduced motion shows the first frame, a blocked start offers Play, and user pause survives a move', async t => {
  const {place, visible, motion, requests} = setup(t, {reduce:true});
  const {video, toggle} = place();
  visible(video);
  assert.equal(video.paused, true);
  assert.equal(toggle.title, 'Play illustration');
  video.blocked = true;
  toggle.fire('click');
  await Promise.resolve();
  assert.equal(toggle.title, 'Play illustration');
  video.blocked = false;
  toggle.fire('click');
  assert.equal(toggle.title, 'Pause illustration');
  assert.equal(video.paused, false);
  toggle.fire('click');
  visible(place().video);
  assert.equal(video.paused, true);
  motion.matches = false;
  motion.fire('change');
  assert.equal(video.paused, false);
  motion.matches = true;
  motion.fire('change');
  assert.equal(video.paused, true);
  assert.equal(toggle.title, 'Play illustration');
  assert.equal(requests.length, 1);
});

test('unsupported VP9 keeps text routes available, without requesting the movie or a fallback', t => {
  const {place, visible, requests} = setup(t, {supported:false});
  const {video, picture, label, toggle, retry} = place();
  visible(video);
  assert.equal(label.textContent, 'This browser can’t play this illustration.');
  assert.equal(picture.loaded, false);
  assert.ok(retry.hidden && toggle.hidden && video.paused);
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
