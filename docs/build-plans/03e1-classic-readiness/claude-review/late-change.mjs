// Late design change: "Tam's custom also needs black crepe tied on the hive before the telling."
// Applies the change to telling-the-bees.json, writes telling-the-bees.v2-crepe.json
// and counts every place an author has to touch.
// Run from the repository root:  node docs/build-plans/03e1-classic-readiness/claude-review/late-change.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const a = JSON.parse(readFileSync(join(here, 'telling-the-bees.json'), 'utf8'));
const touched = [];
const touch = (where, why) => touched.push(`${where}: ${why}`);
const obj = (id) => a.objects.find((o) => o.id === id);
const act = (id) => a.interactions.find((i) => i.id === id);
const loc = (id) => a.locations.find((l) => l.id === id);
const draped = { inside: 'crepe', container: 'hive' };

a.contentVersion = 2;
touch('contentVersion', 'rules changed, so saved games are invalid');

a.objects.push({
  id: 'crepe', name: 'Black crepe', aliases: ['crepe', 'ribbon', 'black ribbon', 'mourning band'],
  startingLocation: 'kitchen', portable: true,
  initialDescription: 'A length of black crepe is folded on the dresser.',
  examination: 'Mourning crepe, kept folded in a drawer for thirty years against the day.',
});
touch('objects[+crepe]', 'new portable object');

a.interactions.push({
  id: 'drape', label: 'tie the crepe on the straw hive', target: 'hive',
  aliases: ['drape', 'tie', 'dress the hive', 'put the hive in mourning'],
  meaning: 'Tie the black crepe round the straw hive.',
  requires: [],
  effect: {
    type: 'store', item: 'crepe', implicit: ['drape', 'tie', 'dress the hive', 'put the hive in mourning'],
    missing: 'You have nothing to dress it with.',
    rejected: 'That is no way to dress a hive.',
    success: 'You tie the black crepe round the straw dome. It hangs very still.',
  },
});
touch('interactions[+drape]', 'new store interaction on the same target as house, knock and tell');

act('tell').requires.push({
  if: draped,
  otherwise: 'You begin, and stop. The hive stands there bare as any working day. It is not dressed for news like this.',
});
touch('interactions.tell.requires', 'third prerequisite');

obj('almanac').clue = 'When I go, put the hive in black, knock three times with the door key and tell them plain. Tell them at the straw hive. They were born in it and will hear news nowhere else.';
touch('objects.almanac.clue', 'the clue must state the new step');

// The objective list has no OR and no "everything except", so the new step multiplies entries.
const housed = { inside: 'swarm', container: 'hive' };
a.objectives.when.splice(0, 1,
  { if: [housed, { complete: 'knocks' }, draped], text: 'Tell the bees' },
  { if: [housed, { complete: 'knocks' }], text: 'Make the hive ready, then tell the bees' });
touch('objectives.when[0]', 'split one entry into two so the goal stays truthful');

loc('yard').details.splice(1, 0, { if: [draped], text: 'Black crepe hangs from the straw hive.' });
touch('locations.yard.details', 'the scene must show the crepe');

const hint = a.hints.find((h) => h.id === 'telling');
hint.clue = 'The almanac on the kitchen table says how to dress the hive, to knock before you speak, and what to knock with.';
hint.solution = 'Tie the black crepe on the straw hive. Holding the door key, knock on it three times. Then tell the bees.';
touch('hints.telling.clue', 'advice text');
touch('hints.telling.solution', 'advice text');

loc('kitchen').description = loc('kitchen').description.replace('His almanac lies open on the table.', 'His almanac lies open on the table, beside the dresser.');
touch('locations.kitchen.description', 'the dresser the crepe sits on must exist in the scene');

writeFileSync(join(here, 'telling-the-bees.v2-crepe.json'), JSON.stringify(a, null, 2) + '\n');
console.log(`Places touched in the adventure file: ${touched.length}`);
for (const t of touched) console.log(` - ${t}`);
console.log('Outside the file: every saved winning command list gains two moves (take crepe, drape).');
