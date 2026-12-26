import { el } from '../shared/story-card.js';

// Effects are installed clips. The server chooses both files from the current
// save. The loop token identifies continuity and never leaves the player.
export function effectControls(panel, foreground, background) {
  const status = el('span');
  status.setAttribute('role', 'status');
  const resume = el('button', 'voice-stop', 'Play sounds');
  resume.type = 'button';
  status.hidden = resume.hidden = true;
  panel.append(status, resume);

  const clips = {};
  let revision, effects, lastEvent, speech, hasVoice, away = false, speaking = false;
  const enabled = channel => effects && channel.enabled() && !away && !document.hidden;

  function update() {
    const blocked = Object.values(clips).some(clip => clip.blocked);
    const failed = Object.values(clips).some(clip => clip.failed);
    status.hidden = resume.hidden = !blocked && !failed;
    resume.textContent = blocked ? 'Play sounds' : 'Retry sounds';
    status.textContent = blocked ? 'Playback blocked.' : failed ? 'Sound unavailable.' : '';
  }

  // Keep the same audio element and playhead through every change of gain.
  // Some phones ignore media volume. Route those clips through Web Audio
  // once it is running. Never divert them into a suspended context.
  let context, hardwareVolume;
  function mix(clip, fade = false) {
    const {audio} = clip;
    if (!audio) return;
    if (clip.frame) cancelAnimationFrame(clip.frame);
    const level = clip === speech ? foreground.volume()
      : (audio.loop ? 0.5 * background.volume() : 0.55 * foreground.volume()) * (speaking ? 0.5 : 1);
    if (!clip.gain) {
      if (!fade) {
        try { audio.volume = level; } catch {}
      }
      if (audio.volume === 1) {
        if (level === 1) return;
        if (context?.state !== 'running') return;
        try {
          const gain = context.createGain();
          gain.connect(context.destination);
          clip.source = context.createMediaElementSource(audio);
          clip.source.connect(gain);
          clip.gain = gain;
          fade = false;
        } catch { return; }
      }
    }
    const start = clip.gain?.gain.value ?? audio.volume;
    const set = value => {
      if (clip.gain) clip.gain.gain.value = value;
      else audio.volume = value;
    };
    if (!fade || start === level) return set(level);
    const then = performance.now();
    const duration = speaking ? 120 : 500;
    function step() {
      const progress = Math.min(1, (performance.now() - then) / duration);
      set(progress === 1 ? level : start + (level - start) * progress);
      clip.frame = progress === 1 ? null : requestAnimationFrame(step);
    }
    clip.frame = requestAnimationFrame(step);
  }

  function enableMixer() {
    if ((!effects && !hasVoice) || !globalThis.AudioContext || context?.state === 'running' || hardwareVolume === false) return;
    if (hardwareVolume === undefined) {
      const probe = document.createElement('audio');
      try { probe.volume = 0.5; } catch {}
      hardwareVolume = probe.volume !== 0.5;
      if (!hardwareVolume) return;
    }
    try { context ??= new AudioContext(); } catch { return; }
    void context.resume().then(() => {
      for (const clip of Object.values(clips)) if (!clip.gain) mix(clip);
      if (speech && !speech.gain) mix(speech);
    }).catch(() => {});
  }
  document.addEventListener('click', enableMixer);

  function prepareSpeech(audio) {
    const clip = speech = {audio};
    mix(clip);
    return () => {
      clip.source?.disconnect();
      clip.gain?.disconnect();
      if (speech === clip) speech = undefined;
    };
  }
  foreground.onVolume(() => {
    if (speech) mix(speech);
    if (clips.event) mix(clips.event);
  });
  background.onVolume(() => { if (clips.ambience) mix(clips.ambience); });

  function release(clip) {
    clip.controller.abort();
    if (!clip.audio) return;
    if (clip.frame) cancelAnimationFrame(clip.frame);
    clip.source?.disconnect();
    clip.gain?.disconnect();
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
      mix(clip);
      audio.addEventListener('error', () => failed(clip), {signal});
      if (!audio.loop) audio.addEventListener('ended', () => stop(kind), {signal});
      audio.src = clip.url = URL.createObjectURL(blob);
      await play(clip);
    } catch { failed(clip); }
  }

  // Views also arrive while waiting for a move, after Undo and on resume.
  // Keep an unchanged loop, and discard any event from an older revision.
  function sync() {
    if (!enabled(foreground) || clips.event?.key !== revision) stop('event');
    if (!enabled(background) || clips.ambience?.key !== effects.ambience) stop('ambience');
    if (enabled(background) && effects.ambience && !clips.ambience) void load('ambience', effects.ambience);
  }
  for (const channel of [foreground, background]) channel.box.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { away = true; sync(); });
  window.addEventListener('pageshow', () => { away = false; sync(); });
  resume.addEventListener('click', () => {
    for (const [kind, clip] of Object.entries(clips)) {
      if (!enabled(kind === 'ambience' ? background : foreground)) continue;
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
    effects = state?.game?.effects;
    hasVoice = state?.game?.voice;
    enableMixer();
    sync();
  }
  function autoplay(action, previous, current) {
    if (!['start','move'].includes(action) || current.revision !== revision ||
        revision === previous?.revision || revision === lastEvent) return;
    lastEvent = revision;
    if (enabled(foreground) && effects.event) void load('event', revision);
  }
  function duck(active) {
    if (active === speaking) return;
    speaking = active;
    for (const clip of Object.values(clips)) mix(clip, true);
  }
  return {view, autoplay, duck, prepareSpeech};
}
