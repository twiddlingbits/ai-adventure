import assert from 'node:assert/strict';
import test from 'node:test';
import { fresh, submit, undo, validEnvelope, validScene } from '../../engine/thinking/session.mjs';

const images = [
  { file: 'landing.webp', kind: 'location', description: 'Private landing guidance' },
  { file: 'landing-evening.webp', kind: 'location', description: 'Private evening guidance' },
  { file: 'rope.webp', kind: 'object', description: 'Private rope guidance' },
  { file: 'notice.webp', kind: 'handout', description: 'Private notice guidance' },
];
const textScene = {
  location: 'Landing',
  description: 'A path skirts the water.',
  exits: ['East into the street'],
  inventory: ['Rope'],
  objective: 'Meet the keeper.',
  optionalObjectives: [],
};
const illustrated = {
  ...textScene,
  inventory: [{ name: 'Rope', image: 'rope.webp' }],
  visibleObjects: [{ name: 'Rail', image: null }],
  image: 'landing.webp',
};
const proposal = (scene = null, handout = null) => ({
  scene, handout, reply: 'You look around.', memory: null, outcome: 'playing',
});
const move = (session, id, result = proposal()) =>
  submit(session, { id, text: 'Look around.' }, () => result, images);
const reload = session => JSON.parse(JSON.stringify(session));

test('illustrated scenes check exact item shapes, roles and nullable images', () => {
  assert.equal(validScene(textScene), true);
  assert.equal(validScene(textScene, images), false);
  assert.equal(validScene(illustrated), false);
  assert.equal(validScene(illustrated, images), true);
  const unnamedArt = { ...illustrated, image: null, inventory: [],
    visibleObjects: Array.from({ length: 16 }, () => ({ name: '🚪'.repeat(80), image: null })) };
  assert.equal(validScene(unnamedArt, []), true);
  const { image, ...missingImage } = illustrated;
  const { visibleObjects, ...missingObjects } = illustrated;
  for (const scene of [
    missingImage, missingObjects, { ...illustrated, catalog: images },
    { ...illustrated, image: 'rope.webp' }, { ...illustrated, image: 'notice.webp' },
    { ...illustrated, image: './landing.webp' }, { ...illustrated, image: 'LANDING.webp' },
    { ...illustrated, image: 'unknown.webp' }, { ...illustrated, image: 1 },
    { ...illustrated, inventory: ['Rope'] },
    { ...illustrated, visibleObjects: Array(1) },
    { ...illustrated, visibleObjects: Array(17).fill({ name: 'Rail', image: null }) },
    { ...illustrated, visibleObjects: [{ name: ' Rail ', image: null, description: 'Private' }] },
    { ...illustrated, visibleObjects: [{ name: 'Rail' }] },
    { ...illustrated, visibleObjects: [{ name: 'Rail', image: 'notice.webp' }] },
    { ...illustrated, visibleObjects: [{ name: 'Rail', image: 'landing.webp' }] },
    { ...illustrated, visibleObjects: [{ name: '', image: null }] },
    { ...illustrated, visibleObjects: [{ name: 'Rail\nOwner', image: null }] },
    { ...illustrated, visibleObjects: [{ name: '\ud800', image: null }] },
    { ...illustrated, visibleObjects: [{ name: 'x'.repeat(161), image: null }] },
  ]) assert.equal(validScene(scene, images), false);
  assert.throws(() => fresh(textScene, images), /Invalid Thinking scene/);
});

test('each illustrated envelope explicitly selects one handout or null', () => {
  for (const field of ['edits', 'memory']) {
    const text = { reply: 'You find a notice.', [field]: field === 'edits' ? [] : null, scene: null, outcome: 'playing' };
    assert.equal(validEnvelope(text, field), true);
    assert.equal(validEnvelope(text, field, images), false);
    assert.equal(validEnvelope({ ...text, handout: null }, field), false);
    assert.equal(validEnvelope({ ...text, handout: null }, field, images), true);
    assert.equal(validEnvelope({ ...text, handout: null }, field, []), true);
    assert.equal(validEnvelope({ ...text, handout: 'notice.webp', scene: illustrated }, field, images), true);
    for (const handout of ['rope.webp', 'landing.webp', '../notice.webp', 'notice.WEBP', ['notice.webp'], undefined])
      assert.equal(validEnvelope({ ...text, handout }, field, images), false);
  }
});

test('illustrated scenes compare by value and image-only changes can be undone', async () => {
  const opening = structuredClone(illustrated);
  const start = fresh(opening, images);
  opening.inventory[0].name = 'Altered opening';
  const equal = Object.fromEntries(Object.entries(illustrated).reverse());
  equal.inventory = [{ image: 'rope.webp', name: 'Rope' }];
  equal.visibleObjects = [{ image: null, name: 'Rail' }];
  const look = await submit(start, { id: '1', text: 'Look around.' }, ({ scene }) => {
    assert.deepEqual(scene, illustrated);
    scene.inventory[0].image = null;
    scene.visibleObjects.push({ name: 'Uncommitted', image: null });
    return proposal(equal);
  }, images);
  assert.deepEqual(start.scene, illustrated);
  assert.deepEqual(look.scene, illustrated);
  assert.equal(undo(look), look);
  assert.deepEqual(look.history, [{ text: 'Look around.', reply: 'You look around.', handout: null }]);

  const later = { ...structuredClone(illustrated), image: 'landing-evening.webp' };
  const dusk = await move(look, '2', proposal(later));
  later.inventory[0].image = null;
  assert.equal(dusk.scene.inventory[0].image, 'rope.webp');
  assert.equal(dusk.scene.image, 'landing-evening.webp');
  const noArt = { ...dusk.scene, inventory: [{ name: 'Rope', image: null }] };
  const changedItem = await move(dusk, '3', proposal(noArt));
  assert.deepEqual(undo(changedItem), dusk);
  assert.deepEqual(undo(reload(dusk)), look);
  assert.doesNotMatch(JSON.stringify(changedItem), /Private (?:landing|rope|notice) guidance|landing-evening\.webp.*kind/);
});

test('handout-only turns can be undone individually and retried without another discovery', async () => {
  const start = fresh(illustrated, images);
  const first = await move(start, 'first', proposal(null, 'notice.webp'));
  const second = await move(first, 'second', proposal(null, 'notice.webp'));
  const checked = reload(await move(second, 'look'));
  assert.equal(await submit(checked, { id: 'second', text: 'Look around.' },
    () => assert.fail('Unexpected repeated response'), images), checked);
  assert.deepEqual(checked.history.map(({ handout }) => handout), ['notice.webp', 'notice.webp', null]);
  const restored = undo(checked);
  assert.deepEqual(restored, first);
  assert.equal(restored.history[0].handout, 'notice.webp');
  assert.deepEqual(undo(restored), start);
});

test('a rejected scene or handout leaves all turn fields available for retry', async () => {
  const start = fresh(illustrated, images);
  const next = { ...illustrated, image: 'landing-evening.webp' };
  for (const [scene, handout] of [[next, 'rope.webp'], [{ ...next, image: 'notice.webp' }, 'notice.webp']]) {
    const response = { ...proposal(scene, handout), outcome: 'won', memory: 'Ended.', reply: 'The story ends.' };
    await assert.rejects(move(start, 'finish', response), /Invalid Thinking reply/);
    assert.deepEqual(start, fresh(illustrated, images));
  }
  const landed = await move(start, 'finish', { ...proposal(next, 'notice.webp'), outcome: 'won', memory: 'Ended.' });
  assert.equal(landed.outcome, 'won');
  assert.equal(landed.memory, 'Ended.');
  assert.equal(landed.history[0].handout, 'notice.webp');
  assert.deepEqual(landed.scene, next);
  assert.deepEqual(undo(landed), start);
});
