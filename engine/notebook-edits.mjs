import { RE2JS } from 're2js';

export const notebookLimit = 8000;
const fieldLimit = 1000;
const patternLimit = 240;
const editLimit = 12;
const fail = error => ({ error });
const missing = 'Match one passage. No match found.';
const repeated = 'Match one passage. More than one match found.';
const overflow = `Keep the notebook within ${notebookLimit} characters.`;
const unsupported = 'Use a simple RE2 pattern without counted repeats, special groups or brace escapes.';
const unicode = 'Use complete Unicode characters.';
const complexity = 'Use a simpler pattern with fewer groups or repetitions.';

function exact(value, ...keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

// Bound parser work before compiling. Unescaped braces are reserved outside
// character classes. Only ordinary captures and (?:...) group syntax are used.
function patternError(pattern) {
  let classFirst = -1;
  let depth = 0;
  let quantifiers = 0;
  let captures = 0;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\') {
      const escape = pattern[++i];
      if (escape === 'Q' || (['x', 'p', 'P'].includes(escape) && pattern[i + 1] === '{')) return unsupported;
      continue;
    }
    if (classFirst !== -1) {
      if (ch === '[') return unsupported;
      if (ch === ']' && i !== classFirst) classFirst = -1;
      continue;
    }
    if (ch === '[') {
      if (pattern[i + 1] === '^') i++;
      classFirst = i + 1;
    } else if (ch === '(') {
      if (++depth > 8) return complexity;
      if (pattern.startsWith('(?:', i)) i += 2;
      else if (pattern[i + 1] === '?') return unsupported;
      else if (++captures > 9) return complexity;
    } else if (ch === ')') {
      depth--;
    } else if (ch === '{') {
      return unsupported;
    } else if ((ch === '*' || ch === '+' || ch === '?') && ++quantifiers > 16) {
      return complexity;
    }
  }
}

function replacementFor(template, matcher) {
  let replacement = '';
  for (let i = 0; i < template.length; i++) {
    let chunk = template[i];
    if (chunk === '$' && template[++i] !== '$') {
      const digit = template[i];
      const next = template[i + 1];
      if (!(digit >= '1' && digit <= '9') || (next >= '0' && next <= '9'))
        return fail('Use $$ for a dollar or $1 through $9 for a capture.');
      const group = Number(digit);
      chunk = group <= matcher.groupCount() ? matcher.group(group) : null;
      if (chunk === null) return fail('Use a capture that participated in the match.');
    }
    if (replacement.length + chunk.length > fieldLimit)
      return fail('Keep expanded replacement within 1000 characters.');
    replacement += chunk;
  }
  return { replacement };
}

function regexSpan(notebook, pattern, template) {
  const error = patternError(pattern);
  if (error) return fail(error);
  try {
    const regex = RE2JS.compile(pattern, RE2JS.MULTILINE);
    if (regex.programSize() > 256) return fail(complexity);
    const matcher = regex.matcher(notebook);
    if (!matcher.find()) return fail(missing);
    const start = matcher.start(), end = matcher.end();
    if (start === end) return fail('Match a nonempty passage.');
    // Search again from the next code point, keeping the full string for
    // anchors and boundaries. A non-overlapping iterator would miss "aaa"/"aa".
    const next = start + (notebook.codePointAt(start) > 0xffff ? 2 : 1);
    if (regex.matcher(notebook).find(next)) return fail(repeated);
    const expansion = replacementFor(template, matcher);
    return expansion.error ? expansion : { start, end, replacement: expansion.replacement };
  } catch {
    return fail('Use a valid RE2 pattern.');
  }
}

function literalSpan(notebook, find, replacement) {
  const start = notebook.indexOf(find);
  if (start < 0) return fail(missing);
  if (notebook.indexOf(find, start + 1) >= 0) return fail(repeated);
  return { start, end: start + find.length, replacement };
}

function applyEdit(notebook, edit, only) {
  if (exact(edit, 'write')) {
    if (!only) return fail('Use write by itself.');
    if (typeof edit.write !== 'string') return fail('Supply a text notebook to write.');
    return { notebook: edit.write };
  }
  if (exact(edit, 'append')) {
    const { append } = edit;
    if (typeof append !== 'string' || !append.length || append.length > fieldLimit || !append.trim())
      return fail('Append 1 to 1000 characters of nonblank text.');
    const separator = notebook && !notebook.endsWith('\n') ? '\n' : '';
    return { notebook: notebook + separator + append };
  }
  const literal = exact(edit, 'find', 'replace');
  if (!literal && !exact(edit, 'pattern', 'replace'))
    return fail('Use find and replace, pattern and replace, append, or write.');
  const { find, pattern, replace } = edit;
  if (typeof replace !== 'string' || replace.length > fieldLimit)
    return fail('Use replacement text of at most 1000 characters.');
  const search = literal ? find : pattern;
  if (typeof search !== 'string' || !search.length || search.length > (literal ? fieldLimit : patternLimit))
    return fail(literal ? 'Find 1 to 1000 characters of literal text.' : 'Use a pattern of 1 to 240 characters.');
  const span = literal ? literalSpan(notebook, find, replace) : regexSpan(notebook, pattern, replace);
  if (span.error) return span;
  return { notebook: notebook.slice(0, span.start) + span.replacement + notebook.slice(span.end) };
}

// Drafts stay local to the batch. Return only a final notebook or a fixed
// diagnostic and the index of its edit. Index zero denotes the whole batch.
export function applyBatch(before, edits) {
  if (typeof before !== 'string' || before.length > notebookLimit) return { error: overflow, index: 0 };
  if (!Array.isArray(edits) || edits.length > editLimit)
    return { error: 'Supply a list of up to 12 edits.', index: 0 };
  if (!before.isWellFormed()) return { error: unicode, index: 0 };
  if (!edits.length) return { notebook: before };
  let notebook = before;
  for (let i = 0; i < edits.length; i++) {
    const edit = edits[i];
    if (edit && typeof edit === 'object' &&
        Object.values(edit).some(value => typeof value === 'string' && !value.isWellFormed()))
      return { error: unicode, index: i + 1 };
    const draft = applyEdit(notebook, edit, edits.length === 1);
    if (draft.error) return { error: draft.error, index: i + 1 };
    if (draft.notebook.length > notebookLimit) return { error: overflow, index: i + 1 };
    if (!draft.notebook.isWellFormed()) return { error: unicode, index: i + 1 };
    notebook = draft.notebook;
  }
  notebook = notebook.trim();
  return notebook ? { notebook } : { error: 'Leave a nonblank notebook.', index: edits.length };
}
