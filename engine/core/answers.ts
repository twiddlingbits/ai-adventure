// Check provenance only. The caller decides whether this span was an attempted answer.
export function suppliedAnswer(text: string, answer: string) {
  if (!answer) return false;
  for (let start = text.indexOf(answer); start !== -1; start = text.indexOf(answer, start + 1)) {
    const left = Array.from(text.slice(0, start)).at(-1) ?? '';
    const right = text.slice(start + answer.length);
    if (!/[\p{L}\p{M}\p{N}_]/u.test(left) && !/^[\p{L}\p{M}\p{N}_]/u.test(right)) return true;
  }
  return false;
}

export function normalizeAnswer(text: string, mode: 'exact' | 'concept') {
  const word = text.normalize('NFC').trim().toLowerCase();
  return mode === 'exact' ? word : word.replace(/^(?:an?|the)\s+/, '').replace(/\s+/g, ' ');
}
