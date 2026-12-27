import {el} from '../shared/story-card.js';

// Count repeated uses of each file across both item lists in a single render.
// Picking up an unrelated item must not restart a movie.
export function itemSlots() {
  const counts = new Map();
  return file => {
    const index = counts.get(file) ?? 0;
    counts.set(file,index+1);
    return 'tile' + index;
  };
}

// Keep the whole touch target clear of doors and objects, including doors
// clamped to the edge of a narrow picture. A crowded scene gets its own slot.
export function replayPosition(frame, targets) {
  const size = 44, inset = 6;
  if (frame.width < size + 2*inset || frame.height < size + 2*inset) return 'aside';
  for (const [side,x] of [['right',frame.right-inset-size], ['left',frame.left+inset],
                          ['center',frame.left+(frame.width-size)/2]]) {
    for (const [edge,y] of [['bottom',frame.bottom-inset-size], ['top',frame.top+inset]]) {
      if (!targets.some(t => x < t.right && x+size > t.left && y < t.bottom && y+size > t.top))
        return edge+'-'+side;
    }
  }
  return 'aside';
}

// Keep the browser's own buffer and playhead. No blob fetch, extra poster or
// second video for the close-up. A slot describes a place on the page, not a
// permanent entitlement to a picture.
export function illustrationPlayer() {
  const clips = new Map(), stills = new Map();
  let retainedFront = null;
  // Turning around temporarily detaches the front view. A single-play
  // location should keep its position until we actually leave that scene.
  function retainFront(url) { retainedFront = url; }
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
    for (const clip of clips.values()) clip.preference(reduced.matches);
  });

  function defer(img, load) {
    stills.set(img, {load,visible:false});
    observer.observe(img);
  }
  function mount(slot, url, picture, button, inspect, loop = true) {
    let clip = [...clips.values()].find(item => item.slot === slot && item.url === url);
    if (!clip) {
      clip = illustrationClip(slot, url, !reduced.matches, loop);
      clips.set(clip.video, clip);
      observer.observe(clip.video);
    }
    clip.bind(picture, button, inspect);
  }
  function enlarge(picture, view) {
    const clip = clips.get(picture.querySelector('video'));
    return clip.enlarge(view);
  }
  function discard() {
    for (const [video, clip] of clips) {
      if (video.isConnected) continue;
      video.pause();
      if (!video.loop && clip.url === retainedFront) continue;
      observer.unobserve(video);
      clips.delete(video);
      video.removeAttribute('src');
      video.load();
    }
    for (const img of stills.keys()) {
      if (img.isConnected) continue;
      observer.unobserve(img);
      stills.delete(img);
    }
  }
  return {defer, mount, enlarge, retainFront, discard};
}

function replayButton() {
  const button = el('button', 'video-replay');
  button.type = 'button';
  button.title = 'Replay video';
  button.setAttribute('aria-label', button.title);
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(icon.namespaceURI, 'path');
  path.setAttribute('d', 'M3 4v6h6 M3.3 9.5A9 9 0 1 1 3.6 15');
  icon.append(path);
  button.append(icon);
  return button;
}

function illustrationClip(slot, url, motion, loop) {
  const video = el('video');
  video.muted = video.defaultMuted = video.playsInline = true;
  video.loop = loop;
  video.preload = 'auto';
  video.disablePictureInPicture = true;
  video.draggable = false;
  video.setAttribute('aria-hidden', 'true');
  const message = el('div', 'video-message');
  const label = el('span');
  label.setAttribute('role', 'status');
  const retry = el('button', 'picture-retry', 'Try again');
  retry.type = 'button';
  message.append(label, retry);
  const replay = loop ? null : replayButton();

  const supported = !!video.canPlayType('video/webm; codecs="vp9"');
  const unsupported = 'This browser can’t play this illustration.';
  let failure = supported ? '' : unsupported;
  let loaded = false, started = false, enlarged = false;
  // A one-time scene change belongs to this view, never to the game clock.
  // Only an explicit replay can leave the settled pose during this visit.
  let finished = !loop && !motion;
  let picture, button, inspect;
  const clip = {slot, url, video, visible:false, preference, bind, sync, enlarge};
  function showLastFrame() {
    if (finished && Number.isFinite(video.duration) && video.duration > 0)
      video.currentTime = Math.max(0,video.duration - 0.001);
  }
  function preference(reduce) {
    if (finished) return;
    if (reduce && !loop) {
      finished = true;
      showLastFrame();
      reflect();
    }
    motion = !reduce;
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
    if (replay) replay.hidden = !loaded || !finished || !!failure;
    if (inspect) inspect.hidden = !failure || enlarged;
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
    if (!motion || finished || (!loop && video.ended)) video.pause();
    else if (video.paused) video.play().catch(error => {
      if (error.name === 'AbortError' || failure || !video.isConnected) return;
      if (error.name === 'NotSupportedError') fail(video.error?.code === 4 ? 'Illustration unavailable.' : unsupported);
      else {
        // The browser may require a gesture even for a silent inline video.
        preference(true);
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
    if (replay) picture.append(replay);
    if (inspect) message.append(inspect);
    reflect();
  }
  function enlarge(view) {
    const placeholder = el('span');
    placeholder.className = 'video-space';
    placeholder.style.height = video.offsetHeight + 'px';
    video.before(placeholder);
    enlarged = true;
    view.append(video, message);
    if (replay) view.append(replay);
    reflect();
    return () => {
      enlarged = false;
      placeholder.replaceWith(video);
      picture.append(message);
      if (replay) picture.append(replay);
      reflect();
    };
  }
  replay?.addEventListener('click', () => {
    if (!finished || !loaded || failure) return;
    // A user gesture may play this clip even when autoplay was suppressed.
    // Reuse the buffered video. No turn, speech or sound event is involved.
    finished = false;
    motion = true;
    video.currentTime = 0;
    reflect();
    sync();
  });
  retry.addEventListener('click', () => {
    failure = '';
    started = false;
    reflect();
    sync();
  });
  video.addEventListener('loadedmetadata', () => {
    showLastFrame();
    reflect();
  });
  video.addEventListener('ended', () => {
    if (!loop) {
      finished = true;
      reflect();
    }
  });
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
