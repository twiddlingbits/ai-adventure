import assert from 'node:assert/strict';
import {test} from 'node:test';
import {itemColumns, routeButtons, useCaptionPosition} from '../../player/thinking/mobile.mjs';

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
