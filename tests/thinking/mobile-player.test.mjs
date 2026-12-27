import assert from 'node:assert/strict';
import {test} from 'node:test';
import {itemColumns, mobilePlayer, routeButtons, useCaptionPosition} from '../../player/thinking/mobile.mjs';

test('audio and site credits move once across desktop, the illustrated menu and the catalog', t => {
  class Element extends EventTarget {
    style = {setProperty() {}, removeProperty() {}};
    append(node) { node.parentNode = this; this.lastElementChild = node; }
    prepend(node) { node.parentNode = this; }
    before(slot) { slot.parentNode = this.parentNode; }
    after(node) { node.parentNode = this.parentNode; }
    replaceWith(node) { node.parentNode = this.parentNode; }
    close() {}
  }
  const nodes = new Map();
  const find = key => {
    if (!nodes.has(key)) nodes.set(key, new Element());
    return nodes.get(key);
  };
  const body = new Element();
  const classes = new Set(['playing','illustrated']);
  body.classList = {contains:key => classes.has(key), remove:key => classes.delete(key),
    toggle:(key, state) => state ? classes.add(key) : classes.delete(key)};
  for (const id of ['#illustrated-room','#illustrated-inventory']) {
    find(id).previousElementSibling = {firstChild:{data:id}};
  }
  const desktop = new EventTarget(), narrow = new EventTarget();
  desktop.matches = true;
  narrow.matches = false;
  const globals = {document:{body, querySelector:find, createComment:() => new Element()},
    window:new EventTarget(), innerHeight:800, matchMedia:query => query.includes('min-width') ? desktop : narrow};
  for (const [key,value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value, configurable:true});
    t.after(() => previous ? Object.defineProperty(globalThis,key,previous) : delete globalThis[key]);
  }
  const bar = find('.master-bar'), dialog = find('#journey-dialog'), footer = new Element();
  const credit = find('.thinking-page > footer .hosting-credit');
  footer.append(credit);
  const panel = new Element(), audio = new Element();
  panel.append(audio);
  panel.querySelector = () => audio.parentNode === panel ? audio : null;
  const player = mobilePlayer();
  player.update(panel);
  assert.equal(audio.parentNode,bar);
  assert.equal(credit.parentNode,footer);
  desktop.matches = false;
  narrow.matches = true;
  narrow.dispatchEvent(new Event('change'));
  player.update(panel);
  assert.equal(audio.parentNode,find('#notes-voice'));
  assert.equal(dialog.lastElementChild,credit);
  narrow.matches = false;
  desktop.matches = true;
  desktop.dispatchEvent(new Event('change'));
  assert.equal(audio.parentNode,bar);
  assert.equal(credit.parentNode,footer);
  bar.hidden = true; // The single-adventure toolkit has no desktop model picker.
  player.update(panel);
  assert.equal(audio.parentNode,panel);
  classes.clear();
  desktop.matches = false;
  narrow.matches = true;
  player.update(panel);
  assert.equal(credit.parentNode,footer);
});

test('Use leaves the transfer strip visible above the first item, even at the bottom of a short window', () => {
  const tile = {left:900, width:90, right:990, top:575, bottom:665};
  const strip = {left:850, right:1150, top:532, bottom:570};
  const place = innerHeight => useCaptionPosition(tile, strip, {width:160,height:34}, {innerWidth:1280,innerHeight}, 610);
  assert.ok(place(700).y + 34 < strip.top);
  assert.ok(place(800).y > tile.bottom);
});

test('a phone caption stays clear of the edge and does not hide Drop here', () => {
  const tile = {left:4, width:50, right:54, top:208, bottom:262};
  const strip = {left:3, right:200, top:182, bottom:207};
  const {x,y} = useCaptionPosition(tile, strip, {width:250,height:48}, {innerWidth:360,innerHeight:640}, 236);
  assert.ok(x > 0 && x + 250 < 360);
  assert.ok(y > tile.bottom);
});

test('only doors on the active artwork can take the place of an exit shortcut', () => {
  const routes = ['Garden', 'Climb the path', 'Stairs'];
  const button = label => {
    const link = {label};
    link.classList = {toggle(name, value) { link[name] = value; }};
    return link;
  };
  const shortcuts = markers => routeButtons(routes, markers, button)
    .filter(item => !item['on-picture']).map(item => item.label);
  assert.deepEqual(shortcuts(undefined), routes);
  assert.deepEqual(shortcuts([{exit:'Garden'}, {exit:'Stairs', handout:'map.webp'}]),
    ['Climb the path', 'Stairs']);
  assert.deepEqual(shortcuts([{exit:'Stairs'}]), ['Garden', 'Climb the path']);
  assert.deepEqual(shortcuts([]), routes);
});

test('a crowded room or a full pack leaves space to use both groups', () => {
  assert.equal(itemColumns(0, 0), '50%');
  assert.equal(itemColumns(4, 1), '70%');
  assert.equal(itemColumns(2, 3), '40%');
  assert.equal(itemColumns(0, 40), '30%');
});
