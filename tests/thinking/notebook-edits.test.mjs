import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBatch } from '../../engine/thinking/notebook-edits.mjs';

const literal = (find, replace) => ({ find, replace });
const regex = (pattern, replace) => ({ pattern, replace });

test('an edit cannot split a Unicode character or create a lone surrogate', () => {
  for (const edit of [literal('\ud83d', 'X'), literal('🙂', '\ude42'), {append:'\ud83d'}, {write:'\ude42'}])
    rejected('🙂', [edit], 1, /Unicode/);
  rejected('\ude42', [], 0, /Unicode/);
});

function rejected(before, edits, index, message) {
  const result = applyBatch(before, edits);
  assert.deepEqual(Object.keys(result).sort(), ['error', 'index']);
  assert.equal(result.index, index);
  assert.match(result.error, message);
}

test('empty batches retain the notebook and sole writes replace it', () => {
  for (const before of ['', ' \n untouched ', 'x'.repeat(4000)]) {
    assert.deepEqual(applyBatch(before, []), { notebook: before });
  }
  assert.deepEqual(applyBatch('Old line.', [{ write: '  New line.\n  Indented.  ' }]), {
    notebook: 'New line.\n  Indented.',
  });
  rejected('', [{ write: 'New line.' }, { append: 'Later.' }], 1, /write by itself/);
  rejected('', [{ append: 'Earlier.' }, { write: 'New line.' }], 2, /write by itself/);
  rejected('', [{ write: '\n \t' }], 1, /nonblank/);
});

test('literal and regex edits share the staged string and trim only once', () => {
  const before = 'Location: Docks\nParcel: player\nPrice: $5';
  const edits = [
    literal('Parcel: player', 'Parcel: Finch'),
    regex('^(Location: ).+$', '$1Wharf'),
    literal('$5', '$1$$'),
    { append: '  Finch promised to wait.  ' },
    literal('  Finch promised to wait.  ', 'Finch promised to wait.'),
  ];
  assert.deepEqual(applyBatch(before, edits), {
    notebook: 'Location: Wharf\nParcel: Finch\nPrice: $1$$\nFinch promised to wait.',
  });
  assert.deepEqual(applyBatch('Old', [literal('Old', ''), { append: 'New' }]), { notebook: 'New' });
  assert.deepEqual(applyBatch('First\n', [{ append: 'Second' }]), { notebook: 'First\nSecond' });
  assert.deepEqual(applyBatch('Start\n  x', [literal('  x', '  y')]), { notebook: 'Start\n  y' });
  rejected('Old', [literal('Old', '')], 1, /nonblank/);
});

test('literal and regex matches include distinct overlapping starts', () => {
  for (const [before, edit] of [
    ['aaa', literal('aa', 'x')], ['aaa', regex('aa', 'x')],
    ['🙂🙂🙂', literal('🙂🙂', 'x')], ['🙂🙂🙂', regex('🙂🙂', 'x')],
  ]) rejected(before, [edit], 1, /more than one match/i);
  rejected('Parcel: oak\nParcel: ash', [regex('^Parcel: .+$', 'Hidden')], 1, /more than one match/i);
  rejected('One', [literal('missing', '')], 1, /no match/i);
  rejected('One', [regex('Missing', '')], 1, /no match/i);
  rejected('a', [regex('^', 'Prefix')], 1, /nonempty passage/i);
  rejected('b', [regex('a*', 'Empty')], 1, /nonempty passage/i);
});

test('overlap searches preserve original anchors, boundaries and Unicode offsets', () => {
  for (const pattern of ['^a+', '\\ba+', '\\Aa+']) {
    assert.deepEqual(applyBatch('aaa!', [regex(pattern, 'x')]), { notebook: 'x!' });
  }
  assert.deepEqual(applyBatch('First\nAaa\nLast', [regex('^A.+$', 'Second')]), {
    notebook: 'First\nSecond\nLast',
  });
  assert.deepEqual(applyBatch('🙂', [regex('.', 'x')]), { notebook: 'x' });
  assert.deepEqual(applyBatch('🙂 first\nParcel: 📫\nEnd', [regex('^Parcel: (.)$', 'Mail: $1')]), {
    notebook: '🙂 first\nMail: 📫\nEnd',
  });
});

test('regex substitutions handle literal dollar, numbered and empty participating captures', () => {
  assert.deepEqual(applyBatch('Box: $5', [regex('^(Box): \\$([0-9]+)$', '$1 price $$ $2 (code $$1)')]), {
    notebook: 'Box price $ 5 (code $1)',
  });
  assert.deepEqual(applyBatch('b!', [regex('^(a*)b', '[$1]')]), { notebook: '[]!' });
  assert.deepEqual(applyBatch('123456789', [regex('(1)(2)(3)(4)(5)(6)(7)(8)(9)', '$9$1')]), { notebook: '91' });
  for (const replacement of ['$10', '$0', '$', '$&', '$' + '{name}', '$01', '$100'])
    rejected('abc', [regex('^(abc)$', replacement)], 1, /through \$9/);
  rejected('abc', [regex('^(abc)$', '$2')], 1, /capture that participated/);
  rejected('bc', [regex('^(a)?bc$', '$1')], 1, /capture that participated/);
  assert.deepEqual(applyBatch('abc\nKeep', [regex('^abc\n', '')]), { notebook: 'Keep' });
});

test('malformed shapes and invalid patterns return only fixed indexed errors', () => {
  for (const edit of [null, [], {}, { find: 'One' }, { find: 'One', replace: 'Two', extra: 'SECRET' },
    { append: 12 }, { append: '   ' }, { pattern: '^One$', replace: false }]) {
    rejected('One', [edit], 1, /use |append |replacement/i);
  }
  rejected('SECRET', [regex('(?SECRET', 'SECRET')], 1, /pattern/i);
  rejected('SECRET', [regex('SECRET(', 'SECRET')], 1, /valid RE2/i);
  rejected('SECRET', [literal('', '')], 1, /1 to 1000/i);
  rejected('SECRET', [regex('', '')], 1, /1 to 240/i);
  const failure = applyBatch('Private line', [{ append: 'First private change' }, literal('Distinct secret', 'New private data')]);
  assert.deepEqual(failure, { error: 'Match one passage. No match found.', index: 2 });
});

test('size limits check each draft and expanded replacements in UTF-16 units', () => {
  const field = '🙂'.repeat(500);
  const full = 'x'.repeat(4000);
  assert.deepEqual(applyBatch(field, [literal(field, 'a'.repeat(1000))]), { notebook: 'a'.repeat(1000) });
  assert.deepEqual(applyBatch('', [{ append: field }]), { notebook: field });
  assert.deepEqual(applyBatch('', [{ write: full }]), { notebook: full });
  rejected('', [{ write: full + '\n' }], 1, /within 4000/);
  rejected(full, [{ append: 'x' }, literal('x', '')], 1, /within 4000/);
  rejected('', [{ append: field + 'x' }], 1, /1 to 1000/);
  rejected('a', [literal(field + 'x', '')], 1, /1 to 1000/);
  rejected('a', [literal('a', field + 'x')], 1, /at most 1000/);
  rejected(full + 'x', [], 0, /within 4000/);
  assert.equal(applyBatch('', Array.from({ length: 12 }, () => ({ append: 'x' }))).notebook, Array(12).fill('x').join('\n'));
  rejected('', Array.from({ length: 13 }, () => ({ append: 'x' })), 0, /up to 12/);
  rejected('', { append: 'x' }, 0, /list/);
  assert.deepEqual(applyBatch('x'.repeat(240), [regex('x'.repeat(240), 'ok')]), { notebook: 'ok' });
  rejected('a', [regex('x'.repeat(241), '')], 1, /1 to 240/);
  assert.equal(applyBatch('a'.repeat(500), [regex('^(a+)$', '$1$1')]).notebook, 'a'.repeat(1000));
  rejected('a'.repeat(501), [regex('^(a+)$', '$1$1')], 1, /expanded replacement/);
  rejected('row\n' + 'x'.repeat(3996), [regex('^(row)$', '$1!')], 1, /within 4000/);
});

test('the bounded RE2 subset rejects costly syntax and keeps simple escapes and groups', () => {
  for (const pattern of ['(?:a{1000}){1000}', '(?=a)a', '(?<=a)b', '(?<name>a)', '(?i)a', '\\Qa\\E']) {
    rejected('ab', [regex(pattern, 'x')], 1, /simple RE2/);
  }
  rejected('aa', [regex('(a)\\1', 'x')], 1, /valid RE2/);
  rejected('a', [regex('('.repeat(9) + 'a' + ')'.repeat(9), 'x')], 1, /fewer groups/);
  rejected('a', [regex('(a)'.repeat(10), 'x')], 1, /fewer groups/);
  rejected('a', [regex('a?'.repeat(17), 'x')], 1, /fewer groups/);
  rejected('a'.repeat(4000), [regex('(a+)+b', 'x')], 1, /no match/i);
  assert.deepEqual(applyBatch('Tag: (x) {y}', [regex('^Tag: [(x) ]+\\{(?:y)\\}$', 'Tag: replaced')]), {
    notebook: 'Tag: replaced',
  });
});

test('an ordered patch to a dense notebook preserves all unrelated lines', () => {
  const lines = Array.from({ length: 120 }, (_, index) => 'Crate ' + String(index).padStart(3, '0') + ': origin');
  const result = applyBatch(lines.join('\n'), [
    regex('^(Crate 037: )origin$', '$1Mira'),
    literal('Crate 037: Mira', 'Crate 037: Finch'),
    { append: 'New note.' },
  ]);
  lines[37] = 'Crate 037: Finch';
  assert.deepEqual(result, { notebook: [...lines, 'New note.'].join('\n') });
});
