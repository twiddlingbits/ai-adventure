import {el} from '../shared/story-card.js';

// Count repeated uses of each file across both item lists in a single render.
// Picking up an unrelated item must not reset a movie or its Pause setting.
export function itemSlots() {
  const counts = new Map();
  return file => {
    const index = counts.get(file) ?? 0;
    counts.set(file,index+1);
    return 'tile' + index;
  };
}

// Keep the browser's own buffer and playhead. No blob fetch, extra poster or
// second video for the close-up. A slot describes a place on the page, not a
// permanent entitlement to a picture.
export function illustrationPlayer() {
  const clips = new Map(), stills = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const clip = clips.get(target);
      if (clip) {
        clip.visible = isIntersecting;
        clip.sync();
      } else if (stills.has(target)) {
        const still = stills.get(target);
        still.visible = isIntersecting;
        showStill(target, still);
      }
    }
  });
  function showStill(target, still) {
    if (!still.visible || !target.isConnected || document.hidden ||
        (document.querySelector('dialog[open]') && !target.closest?.('dialog[open]'))) return;
    observer.unobserve(target);
    stills.delete(target);
    still.load();
  }
  function update() {
    for (const clip of clips.values()) clip.sync();
    for (const [target, still] of stills) showStill(target, still);
  }
  // IntersectionObserver sees through a modal backdrop. Stop the covered
  // movies until the player returns to the story.
  const dialogs = new MutationObserver(update);
  for (const dialog of document.querySelectorAll('dialog')) dialogs.observe(dialog, {attributeFilter:['open']});
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', () => {
    for (const clip of clips.values()) clip.setMotion(!reduced.matches);
  });

  function defer(img, load) {
    stills.set(img, {load,visible:false});
    observer.observe(img);
  }
  function mount(slot, url, picture, button, inspect) {
    let clip = [...clips.values()].find(item => item.slot === slot && item.url === url);
    if (!clip) {
      clip = illustrationClip(slot, url, !reduced.matches);
      clips.set(clip.video, clip);
      observer.observe(clip.video);
    }
    clip.bind(picture, button, inspect);
    return clip.toggle;
  }
  function enlarge(picture, view, zoom) {
    const clip = clips.get(picture.querySelector('video'));
    return clip.enlarge(view, zoom);
  }
  function discard() {
    for (const [video, clip] of clips) {
      if (video.isConnected) continue;
      observer.unobserve(video);
      clips.delete(video);
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    for (const img of stills.keys()) {
      if (img.isConnected) continue;
      observer.unobserve(img);
      stills.delete(img);
    }
  }
  return {defer, mount, enlarge, discard};
}

function illustrationClip(slot, url, motion) {
  const video = el('video');
  video.muted = video.defaultMuted = video.loop = video.playsInline = true;
  video.preload = 'auto';
  video.disablePictureInPicture = true;
  video.draggable = false;
  video.setAttribute('aria-hidden', 'true');
  const toggle = el('button', 'motion-toggle');
  toggle.type = 'button';
  const message = el('div', 'video-message');
  const label = el('span');
  label.setAttribute('role', 'status');
  const retry = el('button', 'picture-retry', 'Try again');
  retry.type = 'button';
  message.append(label, retry);

  const supported = !!video.canPlayType('video/webm; codecs="vp9"');
  const unsupported = 'This browser can’t play this illustration.';
  let failure = supported ? '' : unsupported;
  let loaded = false, started = false, enlarged = false;
  let picture, button, inspect;
  const clip = {slot, url, video, toggle, visible:false, setMotion, bind, sync, enlarge};
  function setMotion(enabled) {
    motion = enabled;
    reflect();
    sync();
  }
  function reflect() {
    picture.classList.toggle('loaded', loaded);
    if (video.videoWidth && video.videoHeight) {
      picture.style.setProperty('--ratio', String(video.videoWidth / video.videoHeight));
    }
    const tile = picture.classList.contains('item-picture') && !enlarged;
    button.hidden = !!failure && !tile && !enlarged;
    video.hidden = !!failure;
    message.hidden = loaded || tile;
    message.classList.toggle('picture-error', !!failure);
    label.textContent = failure || 'Loading illustration…';
    retry.hidden = !failure || !supported;
    if (inspect) inspect.hidden = !failure || enlarged;
    toggle.hidden = !!failure;
    toggle.classList.toggle('playing', motion);
    toggle.title = motion ? 'Pause illustration' : 'Play illustration';
    toggle.setAttribute('aria-label', toggle.title);
  }
  function fail(reason) {
    video.pause();
    loaded = false;
    failure = reason;
    reflect();
  }
  function sync() {
    if (!clip.visible || document.hidden || !video.isConnected || failure || (!enlarged && document.querySelector('dialog[open]'))) {
      video.pause();
      return;
    }
    if (!started) {
      started = true;
      video.src = url;
    }
    if (!motion) video.pause();
    else if (video.paused) video.play().catch(error => {
      if (error.name === 'AbortError' || failure || !video.isConnected) return;
      if (error.name === 'NotSupportedError') fail(video.error?.code === 4 ? 'Illustration unavailable.' : unsupported);
      else {
        // The browser may require a gesture even for a silent inline video.
        setMotion(false);
      }
    });
  }
  function bind(root, opener, details) {
    inspect?.remove();
    picture = root;
    button = opener;
    inspect = details;
    button.prepend(video);
    picture.append(message);
    if (inspect) message.append(inspect);
    reflect();
  }
  function enlarge(view, zoom) {
    const placeholder = el('span');
    placeholder.className = 'video-space';
    placeholder.style.height = video.offsetHeight + 'px';
    video.before(placeholder);
    const home = document.createComment('motion control');
    toggle.before(home);
    enlarged = true;
    view.append(video, message);
    zoom.before(toggle);
    reflect();
    return () => {
      enlarged = false;
      placeholder.replaceWith(video);
      picture.append(message);
      if (home.parentNode) home.replaceWith(toggle);
      else toggle.remove();
      reflect();
    };
  }
  toggle.addEventListener('click', () => setMotion(!motion));
  retry.addEventListener('click', () => {
    failure = '';
    started = false;
    reflect();
    sync();
  });
  video.addEventListener('loadedmetadata', reflect);
  video.addEventListener('loadeddata', () => {
    loaded = true;
    reflect();
  });
  video.addEventListener('error', () => {
    // A rejected HTTP request can also surface as MEDIA_ERR_SRC_NOT_SUPPORTED.
    // Give a capable browser a manual retry, never a download loop.
    fail(video.error?.code === 3 ? unsupported : 'Illustration unavailable.');
  });
  return clip;
}

// Auxiliary targets and the drag image only need a tiny copy of a decoded
// frame. The name remains usable when the tile has not been in view yet.
export function videoThumbnail(video) {
  if (!video || video.readyState < 2) return null;
  const frame = el('canvas');
  const scale = 96 / Math.max(video.videoWidth, video.videoHeight);
  frame.width = Math.max(1, Math.round(video.videoWidth * scale));
  frame.height = Math.max(1, Math.round(video.videoHeight * scale));
  frame.getContext('2d').drawImage(video, 0, 0, frame.width, frame.height);
  return frame;
}
