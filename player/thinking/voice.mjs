import { el } from '../shared/story-card.js';

// Only references to the current public view go back to the server. No client
// prose, provider credentials or local preferences are part of a move.
function pictures({game, back}) {
  const {scene, reverse, history} = game;
  const location = back && reverse ? reverse.image : scene?.image;
  const objects = [...(scene?.visibleObjects ?? []), ...(scene?.inventory ?? [])].map(item => item.image);
  const handouts = history.map(turn => turn.handout);
  return {location, objects, all:new Set([location, ...objects, ...handouts].filter(Boolean))};
}

export function automaticSpeech(action, previous, current, {replies, pictures:describe}) {
  const {game, revision} = current;
  if (!game?.voice || !['start', 'move', 'turn'].includes(action)) return [];
  const turning = action === 'turn';
  if (!turning && previous?.revision === revision) return [];
  const read = !turning && replies;
  const targets = read ? [{reply:game.history.length}] : [];
  if (!describe) return targets;

  const {location, objects} = pictures(current);
  const seen = action !== 'start' && previous?.game ? pictures(previous).all : new Set();
  if (read) for (const file of game.spokenWithReply ?? []) seen.add(file);
  function add(image) {
    if (!image || seen.has(image)) return;
    seen.add(image);
    targets.push({image});
  }
  if (!turning) add(game.history.at(-1)?.handout);
  add(location);
  if (!turning) objects.forEach(add);
  return targets;
}

function waitFor(node, event, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const finish = ({type}) => {
      node.removeEventListener(event, finish);
      node.removeEventListener('error', finish);
      signal.removeEventListener('abort', finish);
      if (type === event) resolve();
      else reject(signal.reason ?? new Error('audio'));
    };
    node.addEventListener(event, finish);
    node.addEventListener('error', finish);
    signal.addEventListener('abort', finish);
  });
}

async function appendAudio(source, body, signal) {
  await waitFor(source, 'sourceopen', signal);
  const buffer = source.addSourceBuffer('audio/mpeg');
  for await (const bytes of body) {
    signal.throwIfAborted();
    buffer.appendBuffer(bytes);
    await waitFor(buffer, 'updateend', signal);
  }
  source.endOfStream();
}

export async function playSpeech(revision, target, signal, started, blocked) {
  const response = await fetch('/api/thinking', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'speak', revision, target}), signal,
  });
  if (response.status === 429) throw new Error('budget');
  if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/mpeg')) throw new Error('audio');
  const audio = new Audio();
  const stream = globalThis.MediaSource?.isTypeSupported?.('audio/mpeg') &&
    response.body?.[Symbol.asyncIterator] && response.body;
  const source = stream ? new MediaSource() : await response.blob();
  signal.throwIfAborted();
  const url = URL.createObjectURL(source);
  // Some browsers require a tap at the instant play() runs. Keep the already
  // fetched clip so this tap doesn't have to wait on another network request.
  async function startAudio() {
    try { await audio.play(); }
    catch (error) {
      if (error.name !== 'NotAllowedError' || signal.aborted) throw error;
      await new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), {once:true});
        blocked(() => resolve(audio.play()));
      });
    }
    started();
  }
  try {
    audio.src = url;
    await Promise.all([
      stream && appendAudio(source, stream, signal),
      startAudio(),
      waitFor(audio, 'ended', signal),
    ]);
  } finally {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  }
}

// Use one cancellable sequence for a reply and its artwork. A manual choice
// replaces that sequence, including any request still waiting for audio.
export function speechQueue(update, play = playSpeech) {
  let current;
  function stop() {
    current?.controller.abort();
    current = null;
    update();
  }
  async function start(revision, targets) {
    stop();
    const controller = new AbortController();
    const {signal} = controller;
    try {
      for (const target of targets) {
        current = {controller, target};
        update(target, 'Loading audio…');
        await play(revision, target, signal,
          () => { if (!signal.aborted) update(target, 'Playing'); },
          resume => {
            if (signal.aborted) return;
            current.resume = resume;
            update(target, 'Select the speaker to play.');
          });
        if (signal.aborted) return;
      }
      stop();
    } catch (error) {
      if (signal.aborted) return;
      stop();
      update(null, error.message === 'budget' ? 'Voice limit reached.'
        : error.name === 'NotAllowedError' ? 'Select a speaker to play audio.'
        : 'Audio unavailable. Select a speaker to retry.');
    }
  }
  function toggle(revision, target) {
    if (JSON.stringify(target) !== JSON.stringify(current?.target)) return start(revision, [target]);
    if (!current?.resume) return stop();
    const {resume} = current;
    current.resume = null;
    resume();
  }
  return {stop, start, toggle, active: () => current};
}

function icon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M3 9h4l5-4v14l-5-4H3z M16 8.5a5 5 0 0 1 0 7 M19 5a10 10 0 0 1 0 14');
  svg.append(path);
  return svg;
}

function preference(name, text) {
  const label = el('label');
  const box = el('input');
  box.type = 'checkbox';
  const key = 'thinking-voice-' + name;
  try { box.checked = localStorage.getItem(key) === 'on'; } catch {}
  box.addEventListener('change', () => {
    try { localStorage.setItem(key, box.checked ? 'on' : 'off'); } catch {}
  });
  label.append(box, text);
  return label;
}

export function voiceControls(form, layout) {
  const panel = el('div', 'voice-controls');
  const replies = preference('replies', 'Read GM replies');
  const images = preference('pictures', 'Describe new pictures');
  const status = el('span', 'voice-status');
  status.setAttribute('role', 'status');
  const viewerControls = el('span', 'viewer-voice');
  const viewerStatus = el('span', 'voice-status');
  viewerStatus.setAttribute('role', 'status');
  const resume = el('button', 'voice-stop', 'Play audio');
  const stop = el('button', 'voice-stop', 'Stop audio');
  resume.type = stop.type = 'button';
  resume.hidden = stop.hidden = true;
  panel.append(replies, images, el('small', '', 'ElevenLabs · uses credits'), status, resume, stop);
  // Keep the transcript tall on a short desktop screen. On the single-column
  // layout keep Stop beside the command, wherever the scene is on the page.
  const split = matchMedia('(min-width:921px) and (min-height:540px)');
  const place = () => split.matches ? layout.append(panel) : form.before(panel);
  split.addEventListener('change', place);
  place();

  function mark(button) {
    const active = !queue.active()?.resume && button.dataset.speech === JSON.stringify(queue.active()?.target);
    button.classList.toggle('speaking', active);
    button.title = (active ? 'Stop reading ' : 'Read aloud · ') + button.dataset.subject;
    button.setAttribute('aria-label', button.title);
  }
  const queue = speechQueue((target, message = '') => {
    status.textContent = message;
    viewerStatus.textContent = message;
    stop.hidden = !target;
    resume.hidden = !queue.active()?.resume;
    for (const button of document.querySelectorAll('.voice-speaker')) mark(button);
  });
  resume.addEventListener('click', () => queue.toggle(revision, queue.active().target));
  stop.addEventListener('click', queue.stop);
  panel.addEventListener('change', event => { if (!event.target.checked) queue.stop(); });
  window.addEventListener('pagehide', queue.stop);

  let revision;
  function attach(parent, target, subject) {
    const button = el('button', 'voice-speaker');
    button.type = 'button';
    button.dataset.subject = subject;
    button.dataset.speech = JSON.stringify(target);
    button.append(icon());
    mark(button);
    button.addEventListener('click', () => void queue.toggle(revision, target));
    parent.append(button);
  }
  function viewer(title, target, subject) {
    viewerControls.replaceChildren();
    attach(viewerControls, target, subject);
    viewerStatus.textContent = queue.active() ? status.textContent : '';
    viewerControls.append(viewerStatus);
    title.after(viewerControls);
  }
  function view(state, locked) {
    panel.hidden = !state?.game?.voice;
    images.hidden = !state?.game?.theme;
    if (revision !== state?.revision || panel.hidden || locked) queue.stop();
    if (panel.hidden || revision !== state?.revision) viewerControls.remove();
    revision = state?.revision;
  }
  function autoplay(action, previous, current) {
    const targets = automaticSpeech(action, previous, current, {
      replies:replies.firstChild.checked, pictures:images.firstChild.checked,
    });
    if (targets.length) void queue.start(current.revision, targets);
  }
  return {view, attach, viewer, autoplay, stop:queue.stop};
}
