import assert from 'node:assert/strict';
import test from 'node:test';
import { start as openGame, submit, undo, validEnvelope, validScene } from '../../engine/thinking/session.mjs';

const images = [
  { file: 'landing.webp', kind: 'location', description: 'Private landing guidance', markers: ['gate', 'path'] },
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
  exits: textScene.exits.map(label => ({ label, marker: null })),
  inventory: [{ name: 'Rope', image: 'rope.webp' }],
  visibleObjects: [{ name: 'Rail', image: null }],
  image: 'landing.webp',
};
const proposal = (scene = null, handout = null) => ({
  scene, handout, reply: 'You look around.', memory: null, outcome: 'playing',
});
const openingAt = (scene) => openGame(() => ({ ...proposal(scene), newlySolved: [] }), images);
const move = (session, id, result = proposal()) =>
  submit(session, { id, text: 'Look around.' }, () => result, images);
const reload = session => JSON.parse(JSON.stringify(session));

test('an examination remembers the public object at the time of the move without inventing progress', async () => {
  const start = await openingAt(illustrated);
  const first = await submit(start, {id:'1', text:'What are the strands made of?'},
    () => ({...proposal(), examined:'rope.webp'}), images);
  assert.deepEqual(first.history[0].examined, illustrated.inventory[0]);
  assert.equal(first.checkpoints.length, 0);
  const away = await move(reload(first), '2', proposal({...illustrated, inventory:[]}));
  assert.deepEqual(away.history[0].examined, illustrated.inventory[0]);
  assert.deepEqual(undo(away), first);
  const back = await move(away, '3', {...proposal(illustrated), examined:'rope.webp'});
  assert.deepEqual(back.history.at(-1).examined, illustrated.inventory[0]);
  assert.deepEqual(undo(back), away);
  const detail = await move(back, '4', {...proposal(null, 'notice.webp'), examined:'rope.webp'});
  assert.equal(detail.history.at(-1).examined, undefined);
  assert.equal(detail.history.at(-1).handout, 'notice.webp');
});

test('an examination cannot unlock private files or add an image to text-only play', async () => {
  const empty = await openingAt({...illustrated, inventory:[]});
  for (const examined of [null, 'rope.webp', 'landing.webp', 'notice.webp', '../secret.webp', 'Rail']) {
    const result = await move(empty, '1', {...proposal(), examined});
    assert.equal(result.history[0].examined, undefined);
  }
  const {handout, ...plain} = proposal();
  assert.equal(validEnvelope({...plain, examined:'rope.webp'}, 'memory'), false);
});

test('solved puzzles belong to accepted turns, survive reload and rewind on undo',async () => {
  const start = await openingAt(illustrated);
  const first = await move(start,'1',{...proposal(), newlySolved:['Rang the bell', 'Found the stairs']});
  const retry = await move(first,'1');
  assert.equal(retry, first);
  const second = await submit(reload(first), {id:'2',text:'Try the door'}, frame => {
    assert.deepEqual(frame.puzzlesSolved,['Rang the bell','Found the stairs']);
    frame.puzzlesSolved.push('Uncommitted');
    return {...proposal(),newlySolved:[' rang the bell ', 'Opened the door', 'Opened the door']};
  },images);
  assert.deepEqual(second.history[1].newlySolved,['Opened the door']);
  const repeat = await move(second,'3',{...proposal(),newlySolved:['OPENED THE DOOR']});
  assert.equal(repeat.history[2].newlySolved,undefined);
  assert.deepEqual(undo(reload(repeat)),first);
  assert.deepEqual(undo(first),start);
});

test('puzzle labels are short public text, checked before committing the turn',async () => {
  const start = await openingAt(illustrated);
  for (const newlySolved of [null, false, 'Lantern', [' '], ['a\nb'], ['a'.repeat(81)], Array(5).fill('a'), [{}]]) {
    await assert.rejects(move(start,'1',{...proposal(),newlySolved}),/Invalid Thinking reply/);
  }
  assert.deepEqual(start, await openingAt(illustrated));
  assert.equal(validEnvelope({scene:null,memory:null,reply:'Hi',outcome:'playing',newlySolved:[]},'memory'),false);
});

test('a long puzzle list stays in history while only recent labels travel to the model',async () => {
  let state = await openingAt(illustrated);
  for (let i=1; i<=34; i++) state = await move(state,String(i),{...proposal(), newlySolved:['Solved '+i]});
  const last = await submit(state,{id:'35',text:'Look'},frame=>{
    assert.equal(frame.puzzlesSolved.length,32);
    assert.equal(frame.puzzlesSolved[0],'Solved 3');
    return {...proposal(),newlySolved:['Solved 1']};
  },images);
  assert.equal(last.history.flatMap(turn=>turn.newlySolved ?? []).length,34);
});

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
});

test('illustrated exits use exact labels and unique markers from the selected picture', () => {
  const linked = { label: 'East into the street', marker: 'gate' };
  const unlinked = { label: 'West to the wharf', marker: null };
  const scene = { ...illustrated, exits: [linked, unlinked, unlinked] };
  assert.equal(validScene(scene, images), true);
  assert.equal(validScene({ ...scene, exits: [{ label: '🚪'.repeat(80), marker: null }] }, images), true);
  assert.equal(validScene({ ...scene, image: 'landing-evening.webp' }, images), false);
  assert.equal(validScene({ ...scene, image: 'landing-evening.webp', exits: [unlinked] }, images), true);
  assert.equal(validScene({ ...scene, image: null }, images), false);
  assert.equal(validScene({ ...scene, image: null, exits: [unlinked] }, images), true);
  assert.equal(validScene({ ...textScene, exits: [unlinked] }), false);
  for (const exits of [
    ['East into the street'],
    [{ label: linked.label }], [{ marker: null }], [{ ...unlinked, extra: '' }],
    [{ ...linked, marker: 'unknown' }], [{ ...linked, marker: 'GATE' }],
    [{ ...linked, marker: 5 }], [{ ...linked, marker: undefined }],
    [linked, { ...unlinked, marker: linked.marker }],
    [Object.create({ inherited: true }, Object.getOwnPropertyDescriptors(linked))],
    [{ ...linked, label: '' }], [{ ...linked, label: 'East\nWest' }],
    [{ ...linked, label: '\ud800' }], [{ ...linked, label: 'x'.repeat(161) }],
    Array(1), Array(17).fill(unlinked),
  ]) assert.equal(validScene({ ...illustrated, exits }, images), false);
});

test('invalid exit accessors and duplicate markers are rejected before a turn commits', async () => {
  const start = await openingAt(illustrated);
  const linked = { label: 'East into the street', marker: 'gate' };
  const getter = () => assert.fail('Exit getter was called');
  const accessors = [
    [Object.defineProperty({ ...linked }, 'label', { get: getter })],
    [Object.defineProperty({ ...linked }, 'marker', { get: getter })],
    Object.defineProperty([linked], '0', { get: getter }),
  ];
  for (const exits of accessors) assert.equal(validScene({ ...illustrated, exits }, images), false);
  for (const exits of [...accessors, [linked, { ...linked, label: 'West to the wharf' }]]) {
    await assert.rejects(move(start, 'open', proposal({ ...illustrated, exits }, 'notice.webp')),
      /Invalid Thinking reply/);
    assert.deepEqual(start, await openingAt(illustrated));
  }
  const retried = await move(start, 'open', proposal({ ...illustrated, exits: [linked] }));
  assert.deepEqual(retried.scene.exits, [linked]);
});

test('a marker-only change is cloned, checkpointed and undone', async () => {
  const start = await openingAt(illustrated);
  const linked = { ...start.scene.exits[0], marker: 'gate' };
  const updated = { ...start.scene, exits: [linked] };
  const marked = await move(start, 'open', proposal(updated));
  assert.deepEqual(marked.scene.exits, [linked]);
  linked.marker = 'path';
  assert.equal(marked.scene.exits[0].marker, 'gate');
  const equal = { ...marked.scene, exits: [{ marker: 'gate', label: linked.label }] };
  const look = await submit(marked, { id: 'look', text: 'Look again.' }, ({ scene }) => {
    scene.exits[0].marker = null;
    return proposal(equal);
  }, images);
  assert.equal(marked.scene.exits[0].marker, 'gate');
  assert.deepEqual(look.scene, marked.scene);
  assert.equal(look.checkpoints.length, 1);
  assert.deepEqual(undo(reload(look)), start);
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
  const start = await openingAt(opening);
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
  const start = await openingAt(illustrated);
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
  const start = await openingAt(illustrated);
  const next = { ...illustrated, image: 'landing-evening.webp' };
  for (const [scene, handout] of [[next, 'rope.webp'], [{ ...next, image: 'notice.webp' }, 'notice.webp']]) {
    const response = { ...proposal(scene, handout), outcome: 'won', memory: 'Ended.', reply: 'The story ends.' };
    await assert.rejects(move(start, 'finish', response), /Invalid Thinking reply/);
    assert.deepEqual(start, await openingAt(illustrated));
  }
  const landed = await move(start, 'finish', { ...proposal(next, 'notice.webp'), outcome: 'won', memory: 'Ended.' });
  assert.equal(landed.outcome, 'won');
  assert.equal(landed.memory, 'Ended.');
  assert.equal(landed.history[0].handout, 'notice.webp');
  assert.deepEqual(landed.scene, next);
  assert.deepEqual(undo(landed), start);
});
