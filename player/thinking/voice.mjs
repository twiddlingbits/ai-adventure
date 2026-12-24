import { el } from '../shared/story-card.js';
import { effectControls } from './effects.mjs';

// Only references to the current public view go back to the server. No client
// prose, provider credentials or local preferences are part of a move.
function objectImages(scene) {
  return [...(scene?.visibleObjects ?? []), ...(scene?.inventory ?? [])].map(item => item.image).filter(Boolean);
}

// The arrival is part of the GM's reply. Only items and handouts have
// separate readings, even if an older pack includes location pictures.
function pictures(game) {
  return new Set([...objectImages(game.scene), ...game.history.map(turn => turn.handout).filter(Boolean)]);
}

export function speechOptions(game) {
  const enabled = game?.voice === true;
  const recordings = game?.recordings;
  const live = enabled && (!recordings || recordings.live === true);
  const images = enabled ? pictures(game) : new Set();
  function canPlay(target) {
    if (!target || !enabled) return false;
    const {reply, image, section, index} = target;
    if (Number.isInteger(reply)) return reply >= 0 && reply <= game.history.length &&
      (live || recordings.replies.includes(reply));
    if (image) return images.has(image) && (live || recordings.images.includes(image));
    const items = section === 'room' ? game.scene?.visibleObjects : section === 'inventory' ? game.scene?.inventory : null;
    return live && Number.isInteger(index) && !!items?.[index];
  }
  return {
    live, canPlay,
    replies: live || (enabled && recordings.replies.some(reply => canPlay({reply}))),
    pictures: live ? !!game.theme : enabled && recordings.images.some(image => images.has(image)),
  };
}

export function automaticSpeech(action, previous, current, {replies, pictures:describe}) {
  const {game, revision} = current;
  if (!game?.voice || !['start', 'move'].includes(action) || previous?.revision === revision) return [];
  const {canPlay} = speechOptions(game);
  const read = replies && canPlay({reply:game.history.length});
  const targets = read ? [{reply:game.history.length}] : [];
  if (!describe) return targets;

  const seen = action !== 'start' && previous?.game ? pictures(previous.game) : new Set();
  if (read) for (const file of game.spokenWithReply ?? []) seen.add(file);
  for (const image of [game.history.at(-1)?.handout, ...objectImages(game.scene)]) {
    if (!image || seen.has(image) || !canPlay({image})) continue;
    seen.add(image);
    targets.push({image});
  }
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
    started(audio);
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
          audio => { if (!signal.aborted) update(target, 'Playing', audio); },
          resume => {
            if (signal.aborted) return;
            current.resume = resume;
            update(target, 'Select Play to continue.');
          });
        if (signal.aborted) return;
      }
      stop();
    } catch (error) {
      if (signal.aborted) return;
      stop();
      update(null, error.message === 'budget' ? 'Voice limit reached.'
        : error.name === 'NotAllowedError' ? 'Playback blocked. Select Play to try again.'
        : 'Audio unavailable. Select Play to retry.');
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

// Keep the full reply readable. Group only this reading into short phrases,
// preserving the original whitespace and emphasis across phrase boundaries.
function passages(line) {
  const original = [...line.childNodes];
  const parts = [], cues = [];
  let cue, words = 0, inWord = false, endOfPhrase = false;
  for (const node of original) {
    let strong;
    for (const text of node.textContent.match(/\s+|\S+/g) ?? []) {
      const space = !text.trim();
      if (space) {
        inWord = false;
        if (endOfPhrase || text.includes('\n')) cue = null;
      }
      if (!cue) {
        if (space) { parts.push(text); continue; }
        cue = {span:el('span'), start:words};
        cues.push(cue);
        parts.push(cue.span);
        strong = null;
      }
      if (!strong && node.nodeName === 'STRONG') {
        strong = el('strong');
        cue.span.append(strong);
      }
      (strong ?? cue.span).append(text);
      if (!space) {
        if (!inWord) cue.end = ++words;
        inWord = true;
        endOfPhrase = words - cue.start >= 6 || /[.!?][”"'’]?$/.test(text);
      }
    }
  }
  line.replaceChildren(...parts);
  return {cues, words, restore:() => line.replaceChildren(...original)};
}

function followNarration(reply, audio) {
  if (!document.body.classList.contains('mobile-game')) return;
  const stream = document.querySelector('#story-stream');
  const follow = document.querySelector('#follow-narration');
  const line = document.querySelectorAll('#transcript .opening-text, #transcript .reply')[reply];
  if (!stream || !follow || !line?.textContent.trim()) return;
  const {cues, words, restore} = passages(line);
  let active, position = stream.scrollTop;
  let time = 0, word = 0;
  function update() {
    if (!line.isConnected || !document.body.classList.contains('mobile-game')) return finish();
    // Estimate 150 words a minute until the browser knows the duration.
    // Spread only the remaining words over the remaining time so a late
    // duration or a longer stream can't pull the reader back up the page.
    const {currentTime = 0, duration} = audio;
    if (currentTime < time) { time = 0; word = 0; }
    const pace = Number.isFinite(duration) && duration > time ? (words - word) / (duration - time) : 2.5;
    word = Math.min(words, word + (currentTime - time) * pace);
    time = currentTime;
    const cue = cues.find(part => part.end > word) ?? cues.at(-1);
    if (active !== cue.span) {
      active?.classList.remove('narrating');
      active = cue.span;
      active.classList.add('narrating');
    }
    if (!follow.hidden || !stream.clientHeight) return;
    const top = stream.getBoundingClientRect().top + stream.clientTop;
    const height = stream.clientHeight;
    let box = active.getBoundingClientRect();
    // With a large font or the keyboard open, follow a wrapped phrase
    // one line at a time if the entire phrase cannot fit.
    if (box.height > height) {
      const lines = active.getClientRects();
      const progress = (word - cue.start) / (cue.end - cue.start);
      box = lines[Math.min(lines.length - 1, Math.floor(progress * lines.length))];
    }
    if (box.top < top || box.bottom > top + height) {
      stream.scrollTop += box.top - top - Math.max(0, (height - box.height) / 3);
      position = stream.scrollTop;
    }
  }
  // scroll also fires for our own movements. Any other position means
  // the reader has taken control, whether by touch, wheel or keyboard.
  function scrolled() { if (stream.scrollTop !== position) follow.hidden = false; }
  function resume() { position = stream.scrollTop; follow.hidden = true; update(); }
  function finish() {
    audio.removeEventListener('timeupdate', update);
    stream.removeEventListener('scroll', scrolled);
    follow.removeEventListener('click', resume);
    follow.hidden = true;
    restore();
  }
  audio.addEventListener('timeupdate', update);
  stream.addEventListener('scroll', scrolled);
  follow.addEventListener('click', resume);
  update();
  return finish;
}

function preference(name, text) {
  const label = el('label');
  const box = el('input');
  box.type = 'checkbox';
  let key;
  function show(available, live) {
    label.hidden = !available;
    // A player who chose free recordings hasn't opted in to spending credits.
    const next = (live ? 'thinking-voice-' : 'thinking-recorded-') + name;
    if (key === next) return;
    key = next;
    try { box.checked = localStorage.getItem(key) === 'on'; } catch { box.checked = false; }
  }
  box.addEventListener('change', () => {
    try { localStorage.setItem(key, box.checked ? 'on' : 'off'); } catch {}
  });
  label.append(box, text);
  return {label, box, show, enabled:() => !label.hidden && box.checked};
}

export function voiceControls(form, layout) {
  const panel = el('div', 'voice-controls');
  const replies = preference('replies', el('span', 'long-label', 'Autoplay GM replies'));
  replies.label.className = 'reply-narration';
  const shortLabel = el('span', 'short-label', 'Narration');
  const creditHint = el('small', '', 'Uses credits');
  shortLabel.append(creditHint);
  replies.label.append(shortLabel);
  const images = preference('pictures', 'Autoplay new items and handouts');
  const source = el('small');
  const status = el('span', 'voice-status');
  status.setAttribute('role', 'status');
  const viewerControls = el('span', 'viewer-voice');
  const viewerStatus = el('span', 'voice-status');
  viewerStatus.setAttribute('role', 'status');
  const resume = el('button', 'voice-stop', 'Play audio');
  const stop = el('button', 'voice-stop', 'Stop audio');
  resume.type = stop.type = 'button';
  resume.hidden = stop.hidden = true;
  panel.append(replies.label, images.label, source, status, resume, stop);
  // Keep the transcript tall on a short desktop screen. On the single-column
  // layout keep Stop beside the command, wherever the scene is on the page.
  const split = matchMedia('(min-width:921px) and (min-height:540px)');
  const place = () => split.matches ? layout.append(panel) : form.before(panel);
  split.addEventListener('change', place);
  place();

  function mark(button) {
    const active = !queue.active()?.resume && button.dataset.speech === JSON.stringify(queue.active()?.target);
    button.classList.toggle('speaking', active);
    button.title = (active ? 'Stop ' : 'Play ') + button.dataset.subject +
      (!active && options.live ? ' (live audio uses credits)' : '');
    button.setAttribute('aria-label', button.title);
  }
  let effects, stopFollowing;
  const queue = speechQueue((target, message = '', audio) => {
    effects?.duck(!!audio);
    stopFollowing?.();
    stopFollowing = audio && Number.isInteger(target.reply) ? followNarration(target.reply, audio) : null;
    status.textContent = message;
    viewerStatus.textContent = message;
    stop.hidden = !target;
    resume.hidden = !queue.active()?.resume;
    for (const button of document.querySelectorAll('.voice-play')) mark(button);
  });
  resume.addEventListener('click', () => queue.toggle(revision, queue.active().target));
  stop.addEventListener('click', queue.stop);
  for (const label of [replies.label, images.label]) {
    label.addEventListener('change', event => { if (!event.target.checked) queue.stop(); });
  }
  window.addEventListener('pagehide', queue.stop);

  let revision, options;
  function attach(parent, target, subject) {
    if (!options.canPlay(target)) return;
    const button = el('button', 'voice-play');
    button.type = 'button';
    button.dataset.subject = subject;
    button.dataset.speech = JSON.stringify(target);
    mark(button);
    button.addEventListener('click', () => void queue.toggle(revision, target));
    parent.append(button);
  }
  function viewer(description, target, subject) {
    viewerControls.remove();
    if (!options.canPlay(target)) return;
    viewerControls.replaceChildren();
    attach(viewerControls, target, subject);
    viewerStatus.textContent = queue.active() ? status.textContent : '';
    viewerControls.append(viewerStatus);
    description.before(viewerControls);
  }
  function view(state, locked) {
    options = speechOptions(state?.game);
    const hasEffects = state?.game?.voice === true && !!state.game.effects;
    if (hasEffects) effects ??= effectControls(panel, preference('effects', 'Sound effects'));
    effects?.view(hasEffects ? state : null);
    panel.hidden = !options.replies && !options.pictures && !hasEffects;
    replies.show(options.replies, options.live);
    creditHint.hidden = !options.live;
    replies.label.title = 'Read new Game Master replies aloud' + (options.live ? ' (uses live audio credits)' : '');
    replies.box.setAttribute('aria-description', replies.label.title);
    images.show(options.pictures, options.live);
    source.textContent = options.live ? 'Live narration uses ElevenLabs credits' : 'Recorded audio';
    if (revision !== state?.revision || panel.hidden || locked) queue.stop();
    if (panel.hidden || revision !== state?.revision) viewerControls.remove();
    revision = state?.revision;
  }
  function autoplay(action, previous, current) {
    effects?.autoplay(action, previous, current);
    const targets = automaticSpeech(action, previous, current, {
      replies:replies.enabled(), pictures:images.enabled(),
    });
    if (targets.length) void queue.start(current.revision, targets);
  }
  return {panel, view, attach, viewer, autoplay, canPlay: target => options.canPlay(target)};
}
