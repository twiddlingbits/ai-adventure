import assert from 'node:assert/strict';
import {test} from 'node:test';
import {itemColumns, routeButtons} from '../../player/thinking/mobile.mjs';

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
