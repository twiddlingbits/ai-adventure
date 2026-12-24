import { el } from '../shared/story-card.js';

// Effects are installed clips. The server chooses both files from the current
// save. The loop token identifies continuity and never leaves the player.
export function effectControls(panel, option) {
  const status = el('span');
  status.setAttribute('role', 'status');
  const resume = el('button', 'voice-stop', 'Play sounds');
  resume.type = 'button';
  status.hidden = resume.hidden = true;
  panel.append(option.label, status, resume);

  const clips = {};
  let revision, effects, lastEvent, away = false, speaking = false;
  const enabled = () => effects && option.enabled() && !away && !document.hidden;

  function update() {
    const blocked = Object.values(clips).some(clip => clip.blocked);
    const failed = Object.values(clips).some(clip => clip.failed);
    status.hidden = resume.hidden = !blocked && !failed;
    resume.textContent = blocked ? 'Play sounds' : 'Retry sounds';
    status.textContent = blocked ? 'Playback blocked.' : failed ? 'Sound unavailable.' : '';
  }

  function volume(audio) {
    const level = audio.loop ? 0.2 : 0.55;
    // Some mobile browsers leave volume under hardware control.
    try { audio.volume = speaking ? level / 4 : level; } catch {}
    audio.muted = speaking && audio.volume === 1;
  }

  function release(clip) {
    clip.controller.abort();
    if (!clip.audio) return;
    clip.audio.pause();
    clip.audio.removeAttribute('src');
    clip.audio.load();
    URL.revokeObjectURL(clip.url);
    clip.audio = null;
  }
  function stop(kind) {
    if (!clips[kind]) return;
    release(clips[kind]);
    delete clips[kind];
    update();
  }

  function failed(clip) {
    if (clip.controller.signal.aborted) return;
    release(clip);
    clip.blocked = false;
    clip.failed = true;
    update();
  }
  async function play(clip) {
    clip.blocked = false;
    update();
    try { await clip.audio.play(); }
    catch (error) {
      if (clip.controller.signal.aborted) return;
      if (error.name !== 'NotAllowedError') return failed(clip);
      clip.blocked = true;
      update();
    }
  }

  async function load(kind, key) {
    const clip = clips[kind] = {controller:new AbortController(), key};
    const {signal} = clip.controller;
    try {
      const response = await fetch('/api/thinking', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal,
        body:JSON.stringify({action:'speak', revision, target:{effect:kind}}),
      });
      if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/mpeg')) return failed(clip);
      const blob = await response.blob();
      if (signal.aborted) return;
      const audio = clip.audio = new Audio();
      audio.loop = kind === 'ambience';
      volume(audio);
      audio.addEventListener('error', () => failed(clip), {signal});
      if (!audio.loop) audio.addEventListener('ended', () => stop(kind), {signal});
      audio.src = clip.url = URL.createObjectURL(blob);
      await play(clip);
    } catch { failed(clip); }
  }

  // Views also arrive while waiting for a move, after Undo and on resume.
  // Keep an unchanged loop, and discard any event from an older revision.
  function sync() {
    if (!enabled() || clips.event?.key !== revision) stop('event');
    if (!enabled() || clips.ambience?.key !== effects.ambience) stop('ambience');
    if (enabled() && effects.ambience && !clips.ambience) void load('ambience', effects.ambience);
  }
  option.label.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { away = true; sync(); });
  window.addEventListener('pageshow', () => { away = false; sync(); });
  resume.addEventListener('click', () => {
    if (!enabled()) return;
    for (const [kind, clip] of Object.entries(clips)) {
      // Retry blocked playback in this gesture, with the clip already loaded.
      if (clip.blocked) void play(clip);
      else if (clip.failed) {
        stop(kind);
        void load(kind, clip.key);
      }
    }
  });

  function view(state) {
    revision = state?.revision;
    effects = state?.game.effects;
    option.show(!!effects, false);
    sync();
  }
  function autoplay(action, previous, current) {
    if (!['start','move'].includes(action) || current.revision !== revision ||
        revision === previous?.revision || revision === lastEvent) return;
    lastEvent = revision;
    if (enabled() && effects.event) void load('event', revision);
  }
  function duck(active) {
    speaking = active;
    for (const clip of Object.values(clips)) if (clip.audio) volume(clip.audio);
  }
  return {view, autoplay, duck};
}
