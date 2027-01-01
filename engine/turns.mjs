import { notebookLimit } from "./notebook-edits.mjs";
const limits = { id: 128, text: 1000, reply: 4000, memory: notebookLimit };
const outcomes = ['playing', 'won', 'lost'];
const sceneTextLimits = { location: 100, description: 420, objective: 180 };
const sceneLists = ['exits', 'inventory', 'optionalObjectives'];
const sceneKeys = [...Object.keys(sceneTextLimits), ...sceneLists];
const illustratedLists = [...sceneLists, 'visibleObjects'];
const illustratedKeys = [...sceneKeys, 'image', 'visibleObjects'];

function exact(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function bounded(value, limit) {
  return typeof value === 'string' && value.length <= limit && !!value.trim();
}

export function validMoveText(text) {
  return bounded(text, limits.text) && text.isWellFormed() && !text.includes("\0");
}

function sceneText(value, limit) {
  return bounded(value, limit) && value.isWellFormed() && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value);
}

function dataValue(object, key) {
  const property = Object.getOwnPropertyDescriptor(object, key);
  return property?.enumerable ? property.value : undefined;
}

function validSceneList(list, validItem) {
  if (!Array.isArray(list) || list.length > 16 || Reflect.ownKeys(list).length !== list.length + 1) return false;
  for (let i = 0; i < list.length; i++) {
    if (!validItem(dataValue(list, i))) return false;
  }
  return true;
}

function plain(value, keys) {
  if (!exact(value, keys)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function findImage(value, images, role) {
  if (typeof value === 'string') return images.find(image => image.file === value && image.kind === role);
}

function validImage(value, images, role) {
  return value === null || !!findImage(value, images, role);
}

function validSceneObject(value, images) {
  return plain(value, ['name', 'image']) && sceneText(dataValue(value, 'name'), 160) &&
    validImage(dataValue(value, 'image'), images, 'object');
}

function validIllustratedExits(list, markers) {
  const used = new Set();
  return validSceneList(list, exit => {
    if (!plain(exit, ['label', 'marker']) || !sceneText(dataValue(exit, 'label'), 160)) return false;
    const marker = dataValue(exit, 'marker');
    if (marker === null) return true;
    if (typeof marker !== 'string' || !Array.isArray(markers) || !markers.includes(marker) || used.has(marker))
      return false;
    used.add(marker);
    return true;
  });
}

/**
 * @typedef {{file: string, kind: string, markers?: string[]}} SceneImage
 * @typedef {{name: string, image: string|null}} SceneObject
 * @typedef {{location: string, description: string, objective: string, optionalObjectives: string[]}} SceneText
 * @typedef {SceneText & ({inventory: string[], exits: string[]}|{image: string|null, inventory: SceneObject[], visibleObjects: SceneObject[], exits: {label: string, marker: string|null}[]})} Scene
 * @typedef {"playing"|"won"|"lost"} Outcome
 * @typedef {{memory: string, outcome: Outcome, scene: Scene}} Snapshot
 * @typedef {{text: string, reply: string, handout?: string|null, examined?: SceneObject, newlySolved?: string[]}} Turn
 * @typedef {Snapshot & {opening: string, history: Turn[], ids: string[], checkpoints: (Snapshot & {length: number})[]}} Session
 */

/**
 * @param {unknown} scene
 * @param {SceneImage[]} [images]
 * @returns {scene is Scene}
 */
export function validScene(scene, images = undefined) {
  const illustrated = images !== undefined;
  if (!plain(scene, illustrated ? illustratedKeys : sceneKeys)) return false;
  let location;
  if (illustrated) {
    if (!Array.isArray(images)) return false;
    const file = dataValue(scene, 'image');
    location = findImage(file, images, 'location');
    if (file !== null && !location) return false;
  }
  if (!Object.entries(sceneTextLimits).every(([key, limit]) => sceneText(dataValue(scene, key), limit))) return false;

  const lists = illustrated ? illustratedLists : sceneLists;
  return lists.every(key => {
    const list = dataValue(scene, key);
    if (!illustrated || key === 'optionalObjectives') return validSceneList(list, item => sceneText(item, 160));
    if (key === 'exits') return validIllustratedExits(list, location && dataValue(location, 'markers'));
    return validSceneList(list, item => validSceneObject(item, images));
  });
}

function sameScene(left, right) {
  if (left === null || right === null) return left === right;
  if (left.image !== right.image || !Object.keys(sceneTextLimits).every(key => left[key] === right[key])) return false;
  const lists = Object.hasOwn(left, 'image') ? illustratedLists : sceneLists;
  return lists.every(key => {
    const other = right[key];
    return left[key].length === other?.length && left[key].every((item, index) => {
      const next = other[index];
      if (typeof item === 'string') return item === next;
      if (key === 'exits') return item.label === next?.label && item.marker === next?.marker;
      return item.name === next?.name && item.image === next?.image;
    });
  });
}

// The provider adapter checks these before attempting a correction. The session
// checks them again at its trust boundary, including for offline responders.
/**
 * @param {unknown} value
 * @param {string} field
 * @param {SceneImage[]} [images]
 * @returns {boolean}
 */
export function validEnvelope(value, field, images = undefined) {
  const keys = ['reply', field, 'outcome', 'scene'];
  if (images !== undefined) keys.push('handout');
  if (images !== undefined && Object.hasOwn(value ?? {}, 'examined')) {
    const file = dataValue(value, 'examined');
    if (file !== null && typeof file !== 'string') return false;
    keys.push('examined');
  }
  if (images !== undefined && Object.hasOwn(value ?? {}, 'newlySolved')) {
    const entries = dataValue(value, 'newlySolved');
    if (!validSceneList(entries, item => sceneText(item, 80)) || entries.length > 4) return false;
    keys.push('newlySolved');
  }
  return exact(value, keys) && keys.every(key => dataValue(value, key) !== undefined) &&
    bounded(value.reply, limits.reply) &&
    outcomes.includes(value.outcome) && (value.scene === null || validScene(value.scene, images)) &&
    (images === undefined || (Array.isArray(images) && validImage(value.handout, images, 'handout')));
}

// The GM can point back to a public object, never grant access to other art.
// Retain its name at the time of the examination, even if it later changes.
function examinedItem(file, before, after) {
  if (!file) return;
  for (const scene of [after, before]) {
    const matches = [...scene.visibleObjects, ...scene.inventory].filter(item => item.image === file);
    if (matches.length) return {name: matches.length === 1 ? matches[0].name : 'Detail', image: file};
  }
}

// Opening a game is a separate GM request. It never creates a player
// command, a checkpoint, a handout or a solved puzzle.
/**
 * @param {(input: {phase:'start', memory:string, recent:Turn[], scene:null, puzzlesSolved?:string[]}) => unknown} respond
 * @param {SceneImage[]} [images]
 * @returns {Promise<Session>}
 */
export async function start(respond, images = undefined) {
  const response = await respond({ phase: 'start', memory: '', recent: [], scene: null,
    ...(images !== undefined && { puzzlesSolved: [] }) });
  if (!validEnvelope(response, 'memory', images) || response.scene === null || response.outcome !== 'playing' ||
      (images !== undefined && (response.handout !== null || response.newlySolved?.length !== 0)) ||
      (response.memory !== null && !bounded(response.memory, limits.memory)))
    throw new Error('Invalid Thinking opening.');
  return { opening: response.reply, memory: response.memory?.trim() ?? '', history: [], outcome: 'playing',
    scene: structuredClone(response.scene), ids: [], checkpoints: [] };
}

/**
 * @param {Session} session
 * @param {{id:string, text:string}} request
 * @param {(input: {phase:'move', opening?:string, memory:string, recent: Turn[], text:string, scene:Scene, puzzlesSolved?:string[]}) => unknown} respond
 * @param {SceneImage[]} [images]
 * @returns {Promise<Session>}
 */
export async function submit(session, request, respond, images = undefined) {
  if (!exact(request, ['id', 'text']) || !bounded(request.id, limits.id) || !bounded(request.text, limits.text))
    throw new Error('Invalid Thinking command.');

  const { id, text } = request;
  const existing = session.ids.indexOf(id);
  if (existing !== -1) {
    if (session.history[existing].text !== text) throw new Error('Command ID already used for different text.');
    return session;
  }
  if (session.outcome !== 'playing') throw new Error('Thinking session has ended.');

  const solved = images === undefined ? [] : session.history.flatMap(turn => turn.newlySolved ?? []);
  const {position, turn, createsUndoPoint} = await advance(session, text, respond, images, solved);
  const next = {...structuredClone(session), ...position};
  if (createsUndoPoint) {
    next.checkpoints.push({
      memory: session.memory, outcome: session.outcome, scene: structuredClone(session.scene), length: session.history.length,
    });
  }
  next.history.push(turn);
  next.ids.push(id);
  return next;
}

// Both session owners apply the same move. The caller decides how much history
// to retain and where to store undo points. Only two exchanges reach the GM.
/** @param {SceneImage[]} [images] @param {string[]} [solved] */
export async function advance(session, text, respond, images = undefined, solved = []) {
  if (!bounded(text, limits.text)) throw new Error('Invalid Thinking command.');
  const recent = session.history.slice(-2).map(({ text, reply }) => ({ text, reply }));
  const previousScene = session.scene;
  // Keep long campaigns bounded in the model request. History retains every label.
  const progress = images === undefined ? {} : { puzzlesSolved: solved.slice(-32) };
  const context = recent.length < 2 ? { opening: session.opening } : {};
  const response = await respond({ phase: 'move', ...context, memory: session.memory, recent, text,
    scene: structuredClone(previousScene), ...progress });
  if (!validEnvelope(response, 'memory', images)) throw new Error('Invalid Thinking reply.');
  const { reply, memory, outcome, scene } = response;
  const handout = images === undefined ? null : response.handout;
  const seen = new Set(solved.map(label => label.toLowerCase()));
  const newlySolved = [];
  for (const label of response.newlySolved ?? []) {
    const key = label.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    newlySolved.push(label.trim());
  }
  if (memory !== null && !bounded(memory, limits.memory))
    throw new Error('Invalid Thinking reply.');

  const position = {memory: memory?.trim() ?? session.memory, outcome, scene: structuredClone(scene ?? previousScene)};
  const createsUndoPoint = position.memory !== session.memory || outcome !== session.outcome ||
    handout !== null || newlySolved.length > 0 || !sameScene(position.scene, previousScene);
  const examined = images === undefined || handout ? undefined : examinedItem(response.examined, previousScene, position.scene);
  const turn = { text, reply, ...(images !== undefined && { handout }),
    ...(examined && { examined }), ...(newlySolved.length && { newlySolved }) };
  return {position, turn, createsUndoPoint};
}

/** @param {Session} session @returns {Session} */
export function undo(session) {
  const checkpoint = session.checkpoints.at(-1);
  if (!checkpoint) return session;

  const next = structuredClone(session);
  const { length, memory, outcome, scene } = next.checkpoints.pop();
  next.memory = memory;
  next.outcome = outcome;
  next.scene = scene;
  next.history.length = length;
  next.ids.length = length;
  return next;
}
