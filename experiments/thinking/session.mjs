const limits = { id: 128, text: 1000, reply: 4000, memory: 4000, turns: 100 };
const outcomes = ['playing', 'won', 'lost'];

function exact(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function bounded(value, limit) {
  return typeof value === 'string' && value.length <= limit && !!value.trim();
}

// The provider adapter checks these before attempting a correction. The session
// checks them again at its trust boundary, including for offline responders.
export function validEnvelope(value, field) {
  return exact(value, ['reply', field, 'outcome']) && bounded(value.reply, limits.reply) &&
    outcomes.includes(value.outcome);
}

export function fresh() {
  return { memory: '', history: [], outcome: 'playing', ids: [], checkpoints: [] };
}

export async function submit(session, request, respond) {
  if (!exact(request, ['id', 'text']) || !bounded(request.id, limits.id) || !bounded(request.text, limits.text))
    throw new Error('Invalid Thinking command.');

  const { id, text } = request;
  const existing = session.ids.indexOf(id);
  if (existing !== -1) {
    if (session.history[existing].text !== text) throw new Error('Command ID already used for different text.');
    return session;
  }
  if (session.outcome !== 'playing') throw new Error('Thinking session has ended.');
  if (session.history.length >= limits.turns) throw new Error('Thinking session has reached its turn limit.');

  const recent = session.history.slice(-2).map(({ text, reply }) => ({ text, reply }));
  const response = await respond({ memory: session.memory, recent, text });
  if (!validEnvelope(response, 'memory')) throw new Error('Invalid Thinking reply.');
  const { reply, memory, outcome } = response;
  if (memory !== null && !bounded(memory, limits.memory))
    throw new Error('Invalid Thinking reply.');

  const next = structuredClone(session);
  next.memory = memory?.trim() ?? session.memory;
  next.outcome = outcome;
  if (next.memory !== session.memory || outcome !== session.outcome) {
    next.checkpoints.push({ memory: session.memory, outcome: session.outcome, length: session.history.length });
  }
  next.history.push({ text, reply });
  next.ids.push(id);
  return next;
}

export function undo(session) {
  const checkpoint = session.checkpoints.at(-1);
  if (!checkpoint) return session;

  const next = structuredClone(session);
  const { length, memory, outcome } = next.checkpoints.pop();
  next.memory = memory;
  next.outcome = outcome;
  next.history.length = length;
  next.ids.length = length;
  return next;
}
