const limits = { id: 128, text: 1000, reply: 4000, memory: 4000, turns: 100 };
const outcomes = ['playing', 'won', 'lost'];
const sceneTextLimits = { location: 100, description: 420, objective: 180 };
const sceneLists = ['exits', 'inventory', 'optionalObjectives'];
const sceneKeys = [...Object.keys(sceneTextLimits), ...sceneLists];

function exact(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function bounded(value, limit) {
  return typeof value === 'string' && value.length <= limit && !!value.trim();
}

function sceneText(value, limit) {
  return bounded(value, limit) && value.isWellFormed() && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value);
}

function dataValue(object, key) {
  const property = Object.getOwnPropertyDescriptor(object, key);
  return property?.enumerable ? property.value : undefined;
}

function validSceneList(list) {
  if (!Array.isArray(list) || list.length > 16 || Reflect.ownKeys(list).length !== list.length + 1) return false;
  for (let i = 0; i < list.length; i++) {
    if (!sceneText(dataValue(list, i), 160)) return false;
  }
  return true;
}

export function validScene(scene) {
  if (!exact(scene, sceneKeys)) return false;
  const prototype = Object.getPrototypeOf(scene);
  return (prototype === Object.prototype || prototype === null) &&
    Object.entries(sceneTextLimits).every(([key, limit]) => sceneText(dataValue(scene, key), limit)) &&
    sceneLists.every(key => validSceneList(dataValue(scene, key)));
}

function sameScene(left, right) {
  if (left === null || right === null) return left === right;
  return Object.keys(sceneTextLimits).every(key => left[key] === right[key]) &&
    sceneLists.every(key => left[key].length === right[key].length &&
      left[key].every((item, index) => item === right[key][index]));
}

// The provider adapter checks these before attempting a correction. The session
// checks them again at its trust boundary, including for offline responders.
export function validEnvelope(value, field) {
  const keys = ['reply', field, 'outcome', 'scene'];
  return exact(value, keys) && keys.every(key => dataValue(value, key) !== undefined) &&
    bounded(value.reply, limits.reply) &&
    outcomes.includes(value.outcome) && (value.scene === null || validScene(value.scene));
}

export function fresh(scene = null) {
  if (scene !== null && !validScene(scene)) throw new Error('Invalid Thinking scene.');
  return { memory: '', history: [], outcome: 'playing', scene: structuredClone(scene), ids: [], checkpoints: [] };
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
  const previousScene = session.scene ?? null;
  const response = await respond({ memory: session.memory, recent, text, scene: structuredClone(previousScene) });
  if (!validEnvelope(response, 'memory')) throw new Error('Invalid Thinking reply.');
  const { reply, memory, outcome, scene } = response;
  if (memory !== null && !bounded(memory, limits.memory))
    throw new Error('Invalid Thinking reply.');

  const next = structuredClone(session);
  next.memory = memory?.trim() ?? session.memory;
  next.outcome = outcome;
  next.scene = structuredClone(scene ?? previousScene);
  if (next.memory !== session.memory || outcome !== session.outcome || !sameScene(next.scene, previousScene)) {
    next.checkpoints.push({
      memory: session.memory, outcome: session.outcome, scene: structuredClone(previousScene), length: session.history.length,
    });
  }
  next.history.push({ text, reply });
  next.ids.push(id);
  return next;
}

export function undo(session) {
  const checkpoint = session.checkpoints.at(-1);
  if (!checkpoint) return session;

  const next = structuredClone(session);
  const { length, memory, outcome, scene } = next.checkpoints.pop();
  next.memory = memory;
  next.outcome = outcome;
  next.scene = scene ?? null;
  next.history.length = length;
  next.ids.length = length;
  return next;
}
