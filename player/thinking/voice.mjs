import { el } from '../shared/story-card.js';
import { effectControls } from './effects.mjs';
import { normalBackground } from '../shared/audio-mix.mjs';

// Only references to the current public view go back to the server. No client
// prose, provider credentials or local preferences are part of a move.
function objectImages(scene) {
  return [...(scene?.visibleObjects ?? []), ...(scene?.inventory ?? [])].map(item => item.image).filter(Boolean);
}

// The arrival is part of the GM's reply. Only items and handouts have
// separate readings.
function visibleImages(game) {
  return new Set([...objectImages(game.scene), ...game.history.map(turn => turn.handout ?? turn.examined?.image).filter(Boolean)]);
}

export function speechOptions(game) {
  const enabled = game?.voice === true;
  const recordings = game?.recordings;
  const live = enabled && (!recordings || recordings.live === true);
  const images = enabled ? visibleImages(game) : new Set();
  function canPlay(target) {
    if (!target || !enabled) return false;
    const {reply, image, section, index} = target;
    if (Number.isInteger(reply)) return reply >= 0 && reply <= game.history.length &&
      (live || recordings.replies.includes(reply));
    if (image) return images.has(image) && !!game.imageText?.[image] && (live || recordings.images.includes(image));
    const items = section === 'room' ? game.scene?.visibleObjects : section === 'inventory' ? game.scene?.inventory : null;
    const item = Number.isInteger(index) && items?.[index];
    return live && !!item && (!item.image || canPlay({image:item.image}));
  }
  return {
    live, canPlay,
    replies: live || (enabled && recordings.replies.some(reply => canPlay({reply}))),
  };
}

export function automaticSpeech(action, previous, current) {
  const {game, revision} = current;
  if (!game?.voice || !['start', 'move'].includes(action) || previous?.revision === revision) return [];
  const target = {reply:game.history.length};
  return speechOptions(game).canPlay(target) ? [target] : [];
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
  function request(fields, signal) {
    return fetch('/api/thinking', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'speak', revision, ...fields}), signal,
    });
  }
  const response = await request({target}, signal);
  if (response.status === 429) throw new Error('budget');
  if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/mpeg')) throw new Error('audio');
  try {
    await playResponse(response, signal, started, blocked);
  } catch (error) {
    const check = response.headers.get('X-Narration-Id');
    // A later part can exceed the allowance after HTTP 200. Check only
    // that stream. Never send another reading target or retry on Stop.
    if (check && !signal.aborted && error.name !== 'NotAllowedError') {
      const status = await request({check}, AbortSignal.any([signal, AbortSignal.timeout(2000)]))
        .catch(() => null);
      if (status?.status === 429) throw new Error('budget');
    }
    throw error;
  }
}

async function playResponse(response, signal, started, blocked) {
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

// A manual choice replaces the current reading, including a pending request.
export function speechQueue(update, play = playSpeech) {
  let current;
  function stop() {
    clearTimeout(current?.timer);
    current?.controller.abort();
    current = null;
    update();
  }
  function fail(error) {
    const {target} = current;
    stop();
    const message = error?.message === 'budget' ? 'Voice limit reached.'
      : error?.name === 'NotAllowedError' ? 'Select Play to try again.'
      : 'Narration is unavailable. Select Play to try again.';
    update(null, message, null, target);
  }
  async function start(revision, targets, intro) {
    stop();
    const controller = new AbortController();
    const {signal} = controller;
    try {
      // A pending introduction owns no Play button. A manual reading can
      // replace it immediately, and cancellation never spends a speech call.
      if (intro) {
        current = {controller};
        await intro(signal);
        if (signal.aborted) return;
      }
      for (const target of targets) {
        const reading = current = {controller, target};
        // Bound loading and mid-sentence stalls, not the length of the reading
        // or the time someone takes to grant browser playback permission.
        function progress() {
          if (current !== reading) return;
          clearTimeout(reading.timer);
          reading.timer = setTimeout(fail, 30_000);
        }
        progress();
        update(target, 'Loading audio…');
        await play(revision, target, signal,
          audio => {
            if (signal.aborted) return;
            progress();
            let position = audio.currentTime;
            audio.addEventListener('timeupdate', () => {
              if (audio.currentTime > position) progress();
              position = audio.currentTime;
            }, {signal});
            update(target, 'Playing', audio);
          },
          resume => {
            if (signal.aborted) return;
            clearTimeout(reading.timer);
            current.resume = () => { progress(); resume(); };
            update(target, 'Select Play to continue.');
          });
        clearTimeout(reading.timer);
        if (signal.aborted) return;
      }
      stop();
    } catch (error) {
      if (signal.aborted) return;
      fail(error);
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

// Illustrated phones and two-page layouts scroll the transcript. Short
// windows and single-column text games scroll the page.
function storyReader(stream) {
  return getComputedStyle(stream).overflowY === 'auto' ? stream : document.scrollingElement;
}

function readingBounds(stream, port) {
  let top = port === stream ? stream.getBoundingClientRect().top + stream.clientTop
    : document.querySelector('.master-bar')?.offsetHeight ?? 0;
  let bottom = port === stream ? top + stream.clientHeight : port.clientHeight;
  const viewport = window.visualViewport;
  if (viewport?.scale === 1) {
    top = Math.max(top, viewport.offsetTop);
    bottom = Math.min(bottom, viewport.offsetTop + viewport.height);
  }
  return {top, bottom};
}

export function revealEnding() {
  const ending = document.querySelector('#ending');
  if (!ending || ending.hidden) return;
  const stream = document.querySelector('#story-stream');
  const port = storyReader(stream);
  const {top, bottom} = readingBounds(stream, port);
  if (bottom <= top) return;
  const label = document.querySelector('#ending-label').getBoundingClientRect();
  const title = document.querySelector('#ending-title').getBoundingClientRect();
  // Keep the closing sentences in view. On a very short screen the
  // outcome takes priority over the subtitle and the action buttons.
  const edge = Math.min(title.bottom + 8, label.top + bottom - top);
  if (edge > bottom) port.scrollTop += Math.ceil(edge - bottom);
}

function followNarration(reply, audio, waiting) {
  const stream = document.querySelector('#story-stream');
  const follow = document.querySelector('#follow-narration');
  const lines = document.querySelectorAll('#transcript .opening-text, #transcript .reply');
  const line = lines[reply];
  if (!stream || !follow || !line?.textContent.trim()) return;
  const {cues, words, restore} = passages(line);
  const reader = () => storyReader(stream);
  const viewport = window.visualViewport;
  let active, port = reader(), position = waiting?.port === port ? waiting.position : port.scrollTop;
  let time = 0, word = 0;
  function update() {
    if (!line.isConnected) return finish();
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
    // A wheel or touch can change the position before its scroll event arrives.
    scrolled();
    if (!follow.hidden) return;
    const {top, bottom} = readingBounds(stream, port);
    const height = bottom - top;
    if (height <= 0) return;
    let box = active.getBoundingClientRect();
    // With a large font or the keyboard open, follow a wrapped phrase
    // one line at a time if the entire phrase cannot fit.
    if (box.height > height) {
      const lines = active.getClientRects();
      if (!lines.length) return;
      const progress = (word - cue.start) / (cue.end - cue.start);
      box = lines[Math.min(lines.length - 1, Math.floor(progress * lines.length))];
    }
    if (box.top < top || box.bottom > bottom) {
      port.scrollTop += box.top - top - Math.max(0, (height - box.height) / 3);
      position = port.scrollTop;
    }
  }
  // scroll also fires for our own movements. Any other position means
  // the reader has taken control, whether by touch, wheel or keyboard.
  function scrolled() {
    const current = reader();
    if (port !== current) {
      port = current;
      position = port.scrollTop;
    } else if (port.scrollTop !== position) follow.hidden = false;
  }
  function resized() {
    port = reader();
    position = port.scrollTop;
    update();
  }
  function resume() { follow.hidden = true; resized(); }
  function ended() {
    if (!line.isConnected || reply !== lines.length - 1) return;
    scrolled();
    if (follow.hidden) revealEnding();
  }
  function finish() {
    audio.removeEventListener('timeupdate', update);
    audio.removeEventListener('ended', ended, {capture:true});
    stream.removeEventListener('scroll', scrolled);
    window.removeEventListener('scroll', scrolled);
    window.removeEventListener('resize', resized);
    viewport?.removeEventListener('resize', resized);
    follow.removeEventListener('click', resume);
    follow.hidden = true;
    restore();
  }
  audio.addEventListener('timeupdate', update);
  // Run before the playback promise resolves and clears the reading.
  audio.addEventListener('ended', ended, {capture:true});
  stream.addEventListener('scroll', scrolled);
  window.addEventListener('scroll', scrolled);
  window.addEventListener('resize', resized);
  viewport?.addEventListener('resize', resized);
  follow.addEventListener('click', resume);
  update();
  return finish;
}

function audioPreference(name, title) {
  const key = 'thinking-audio-' + name;
  const row = el('div','audio-channel');
  const label = el('label');
  const box = el('input');
  box.type = 'checkbox';
  box.autocomplete = 'off';
  box.checked = true;
  function restore() {
    const saved = localStorage.getItem(key) ?? localStorage.getItem('thinking-audio');
    box.checked = saved == null
      ? localStorage.getItem('thinking-voice-audio') !== 'off' && localStorage.getItem('thinking-recorded-audio') !== 'off'
      : saved !== 'off';
  }
  try { restore(); } catch { /* The checkbox still remembers the choice while this page is open. */ }
  box.addEventListener('change', () => {
    try { localStorage.setItem(key, box.checked ? 'on' : 'off'); } catch {}
  });
  label.append(box, title);
  row.append(label);
  return {row, box, key, restore, enabled:() => !row.hidden && box.checked};
}

function backgroundPreference() {
  const channel = audioPreference('background', 'Background');
  const key = 'thinking-audio-background-level';
  const choices = [
    {label:'Quiet', volume:0.05},
    {label:'Normal', volume:normalBackground},
    {label:'Loud', volume:0.4},
  ];
  function savedLevel() {
    const saved = Number(localStorage.getItem(key));
    // Keep quiet and normal, and map higher settings on the old scale to loud.
    return Number.isInteger(saved) && saved >= 1 && saved <= 5 ? Math.min(saved, choices.length) : 2;
  }
  let level = 2;
  try { level = savedLevel(); } catch { /* The controls still work for this visit. */ }
  const levels = el('div','audio-levels');
  levels.setAttribute('role','radiogroup');
  levels.setAttribute('aria-label','Background volume');
  let onVolume;
  for (const [index, choice] of choices.entries()) {
    const i = index + 1;
    const step = el('input');
    step.type = 'radio';
    step.autocomplete = 'off';
    step.name = key;
    step.value = String(i);
    step.checked = i === level;
    step.title = 'Background: ' + choice.label;
    step.setAttribute('aria-label',step.title);
    step.addEventListener('change', () => {
      if (!step.checked) return;
      level = i;
      try { localStorage.setItem(key, String(i)); } catch {}
      onVolume?.();
    });
    levels.append(step);
  }
  channel.row.append(levels);
  function restoreLevel() {
    level = savedLevel();
    for (const step of levels.children) step.checked = step.value === String(level);
    onVolume?.();
  }
  return {...channel, levelKey:key, restoreLevel, volume:() => choices[level - 1].volume, onVolume:callback => { onVolume = callback; }};
}

export function voiceControls(form, layout) {
  const panel = el('div', 'voice-controls');
  const group = el('div', 'audio-option');
  group.setAttribute('role','group');
  group.setAttribute('aria-label','Audio');
  const foreground = audioPreference('narration','Narration/SFX');
  const background = backgroundPreference();
  const channels = el('div', 'audio-channels');
  channels.append(foreground.row, background.row);
  group.append(el('strong','audio-title','Audio'), channels);
  const status = el('span', 'voice-status');
  status.setAttribute('role', 'status');
  const viewerControls = el('span', 'viewer-voice');
  const viewerStatus = el('span', 'voice-status');
  viewerStatus.setAttribute('role', 'status');
  const warning = el('span', 'voice-warning');
  warning.setAttribute('role', 'alert');
  const resume = el('button', 'voice-stop', 'Play audio');
  const stop = el('button', 'voice-stop', 'Stop audio');
  resume.type = stop.type = 'button';
  resume.hidden = stop.hidden = true;
  panel.append(group, status, resume, stop);
  // A pack may contain only on-demand captions. Leave the scene full size
  // until playback needs a status, Stop or retry control.
  function syncPanel() {
    panel.hidden = group.hidden && !status.textContent && stop.hidden && resume.hidden;
  }
  // Keep the transcript tall on a short desktop screen. On the single-column
  // layout keep Stop beside the command, wherever the scene is on the page.
  const split = matchMedia('(min-width:921px) and (min-height:540px)');
  const place = () => split.matches ? layout.append(panel) : form.before(panel);
  split.addEventListener('change', place);
  place();

  function mark(button) {
    const active = !queue.active()?.resume && button.dataset.speech === JSON.stringify(queue.active()?.target);
    button.classList.toggle('speaking', active);
    button.title = (active ? 'Stop ' : 'Play ') + button.dataset.subject;
    button.setAttribute('aria-label', button.title);
  }
  let stopFollowing, viewerTarget, selectedButton, waiting;
  function showMessage(target, message) {
    const key = JSON.stringify(target);
    warning.remove();
    if (key === viewerTarget) viewerStatus.textContent = message;
    if (key === viewerTarget && viewerControls.closest('dialog[open]')) return;
    const matches = node => node?.isConnected && node.dataset.speech === key && node.parentElement !== viewerControls;
    const button = matches(selectedButton) ? selectedButton : [...document.querySelectorAll('.voice-play')].find(matches);
    if (!button) { status.textContent = message; return; }
    warning.textContent = message;
    // The handout itself defines the coordinate system for its exit markers.
    const host = button.parentElement;
    if (host.classList.contains('handout-picture')) host.before(warning);
    else host.prepend(warning);
  }
  // Restore preferences before the effects player resumes a cached page.
  window.addEventListener('pageshow', event => { if (event.persisted) syncPreferences(); });
  const effects = effectControls(panel, foreground, background);
  const queue = speechQueue((target, message = '', audio, failed) => {
    effects.duck(!!audio);
    stopFollowing?.();
    stopFollowing = audio && Number.isInteger(target.reply) ? followNarration(target.reply, audio, waiting) : null;
    if (!target || audio) waiting = null;
    warning.remove();
    status.textContent = failed ? '' : message;
    viewerStatus.textContent = JSON.stringify(target) === viewerTarget ? message : '';
    if (failed) showMessage(failed, message);
    stop.hidden = !target;
    resume.hidden = !queue.active()?.resume;
    syncPanel();
    for (const button of document.querySelectorAll('.voice-play')) mark(button);
  });
  function toggleReading(target) {
    // One Play gesture can unlock the already loaded effects and the reading.
    // A Stop gesture must never start another sound.
    const current = queue.active();
    if (!current || current.resume || JSON.stringify(current.target) !== JSON.stringify(target))
      effects.resumeSounds();
    return queue.toggle(revision, target);
  }
  resume.addEventListener('click', () => toggleReading(queue.active().target));
  stop.addEventListener('click', queue.stop);
  foreground.box.addEventListener('change', () => queue.stop());
  // Other tabs share the preferences. On history restoration the browser may
  // also have restored the inputs independently of the current mix.
  function syncPreferences(key) {
    if (key && ![foreground.key, background.key, background.levelKey].includes(key)) return;
    try {
      if (!key || key === foreground.key) {
        const muted = !foreground.box.checked;
        foreground.restore();
        if (muted || !foreground.box.checked) queue.stop();
      }
      if (!key || key === background.levelKey) background.restoreLevel();
      if (!key || key === background.key) background.restore();
    } catch { return; } // Storage may be unavailable on this visit.
    effects.sync();
  }
  window.addEventListener('storage', event => syncPreferences(event.key));
  window.addEventListener('pagehide', queue.stop);

  let revision, options;
  function attach(parent, target, subject) {
    if (!options.canPlay(target)) return;
    const button = el('button', 'voice-play');
    button.type = 'button';
    button.dataset.subject = subject;
    button.dataset.speech = JSON.stringify(target);
    mark(button);
    button.addEventListener('click', () => {
      selectedButton = button;
      if (!foreground.row.hidden && !foreground.enabled()) {
        showMessage(target, 'Turn on Narration/SFX to listen.');
        return;
      }
      void toggleReading(target);
    });
    parent.append(button);
  }
  function viewer(description, target, subject) {
    viewerControls.remove();
    viewerTarget = JSON.stringify(target);
    if (!options.canPlay(target)) return;
    viewerControls.replaceChildren();
    attach(viewerControls, target, subject);
    viewerStatus.textContent = JSON.stringify(queue.active()?.target) === viewerTarget ? status.textContent : '';
    viewerControls.append(viewerStatus);
    description.before(viewerControls);
  }
  function view(state, locked) {
    selectedButton = null;
    options = speechOptions(state?.game);
    const tracks = state?.game?.effects;
    foreground.row.hidden = !options.replies && !tracks?.hasEvents;
    background.row.hidden = !tracks?.hasBackground;
    group.hidden = foreground.row.hidden && background.row.hidden;
    effects.view(state);
    if (revision !== state?.revision || !state?.game?.voice || locked) queue.stop();
    if (!state?.game?.voice || revision !== state?.revision) viewerControls.remove();
    syncPanel();
    revision = state?.revision;
  }
  function autoplay(action, previous, current, intro) {
    effects.autoplay(action, previous, current);
    if (!foreground.enabled()) return false;
    const targets = automaticSpeech(action, previous, current);
    if (!targets.length) return false;
    void queue.start(current.revision, targets, intro);
    // A reader can scroll back while the final audio is still loading.
    if (document.querySelector('#ending')?.hidden === false) {
      const port = storyReader(document.querySelector('#story-stream'));
      waiting = {port, position:port.scrollTop};
    }
    return true;
  }
  return {panel, view, attach, viewer, autoplay, replayEvent:effects.replayEvent,
    canPlay: target => options.canPlay(target)};
}
