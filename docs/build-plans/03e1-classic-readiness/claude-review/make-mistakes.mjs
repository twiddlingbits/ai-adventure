// Writes deliberately broken copies of telling-the-bees.json into ./mistakes/
// and prints what the documented runner says about each.
// Run from the repository root:  node docs/build-plans/03e1-classic-readiness/claude-review/make-mistakes.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, process.argv[2] ?? 'telling-the-bees.json'), 'utf8');
const out = join(here, 'mistakes');
mkdirSync(out, { recursive: true });

const edit = (fn) => { const a = JSON.parse(source); fn(a); return JSON.stringify(a, null, 2) + '\n'; };
const obj = (a, id) => a.objects.find((o) => o.id === id);
const act = (a, id) => a.interactions.find((i) => i.id === id);
const loc = (a, id) => a.locations.find((l) => l.id === id);

const WIN = ['take key', 'take smoker', 'light smoker', 'south', 'take basket', 'examine straw hive', 'gap',
  'smoke swarm', 'take swarm', 'unbolt gate', 'west', 'house the bees', 'knock', 'knock', 'knock', 'tell the bees'];

const cases = [
  ['m01-trailing-comma', 'JSON syntax: trailing comma after the last counter',
    () => source.replace('"limit": 3\n    }\n  ],', '"limit": 3\n    },\n  ],'), []],
  ['m02-route-typo', 'Reference typo: a route leads to "orchrad"',
    () => edit((a) => { loc(a, 'yard').routes.find((r) => r.id === 'gap').to = 'orchrad'; }), []],
  ['m03-condition-typo', 'Reference typo inside a condition: {"held":"baskt"} on the swarm take rule',
    () => edit((a) => { obj(a, 'swarm').take[1].if = { held: 'baskt' }; }), []],
  ['m04-if-shape-detail', 'Shape: a location detail uses one condition object where a list is required',
    () => edit((a) => { loc(a, 'yard').details[4].if = { switched: 'gate' }; }), []],
  ['m05-if-shape-requires', 'Shape: an interaction prerequisite uses a list where one condition is required',
    () => edit((a) => { act(a, 'tell').requires[1].if = [{ complete: 'knocks' }]; }), []],
  ['m06-field-typo', 'Field typo: "otherwize" instead of "otherwise"',
    () => edit((a) => { const r = act(a, 'knock').requires[1]; r.otherwize = r.otherwise; delete r.otherwise; }), []],
  ['m07-optional-field-typo', 'Optional field typo: "initalDescription" on the door key',
    () => edit((a) => { const k = obj(a, 'key'); k.initalDescription = k.initialDescription; delete k.initialDescription; }), []],
  ['m08-not-portable', 'Logic: forgot "portable": true on the swarm (file may load, game cannot be won)',
    () => edit((a) => { delete obj(a, 'swarm').portable; }), WIN],
  ['m09-known-without-fact', 'Logic: route waits on {"known":"hive"} but the hive has no clue or fact',
    () => edit((a) => { delete obj(a, 'hive').fact; }), WIN],
  ['m10-missing-implicit', 'Store effect without the "implicit" list',
    () => edit((a) => { delete act(a, 'house').effect.implicit; }), []],
  ['m11-builtin-name', 'Interaction id reuses a built-in verb: "take"',
    () => edit((a) => { act(a, 'lure').id = 'take'; }), []],
  ['m12-counter-typo', 'Counter typo: the finish rule checks {"complete":"knock"}',
    () => edit((a) => { act(a, 'tell').requires[1].if = { complete: 'knock' }; }), []],
  ['m13-unwinnable-gate', 'Logic: bolt moved to the yard side object that does not exist; unbolt requires holding the key it never needs (still loads?)',
    () => edit((a) => { act(a, 'unbolt').requires.push({ if: { held: 'swarm', not: true }, otherwise: 'Your hands are full of bees.' }); }), WIN],
  ['m14-duplicate-id', 'Two objects share the id "hive"',
    () => edit((a) => { obj(a, 'box').id = 'hive'; }), []],
  ['m15-text-too-long', 'An ending longer than 500 characters',
    () => edit((a) => { act(a, 'tell').effect.ending = 'x'.repeat(520); }), []],
];

const root = process.cwd();
for (const [name, what, make, moves] of cases) {
  const file = join(out, `${name}.json`);
  writeFileSync(file, make());
  const rel = relative(root, file).replaceAll('\\', '/');
  const run = spawnSync(process.execPath, ['scripts/try-adventure.mjs', rel, ...moves], { encoding: 'utf8' });
  const text = (run.stdout + run.stderr).trim().split('\n');
  const tail = moves.length ? text.slice(-14).join('\n') : text.slice(0, 6).join('\n');
  console.log(`\n=== ${name}: ${what}\n[exit ${run.status}]\n${tail.slice(0, 900)}`);
}
