// Only the doors in the current view replace shortcuts. Keep a complete list
// in the menu, including exits on handouts or the other side of the room.
export function routeButtons(exits, markers, makeButton) {
  const doors = new Set(markers?.filter(marker => !marker.handout).map(marker => marker.exit));
  return exits.map(label => {
    const button = makeButton(label);
    button.classList.toggle('on-picture', doors.has(label));
    return button;
  });
}

export function itemColumns(here, carrying) {
  const share = Math.max(1, here) / (Math.max(1, here) + Math.max(1, carrying));
  // Always leave room to read both headings and reach the first item.
  return Math.round(Math.max(.3, Math.min(.7, share)) * 100) + '%';
}

// Keep both the object and the transfer target visible, even in a short window.
export function useCaptionPosition(box, strip, {width, height}, {innerWidth, innerHeight}, pointerY) {
  const gap = 12, margin = 8;
  const clamp = (value, limit) => Math.max(margin, Math.min(value, limit - margin));
  const x = clamp(box.left + (box.width - width) / 2, innerWidth - width);
  const above = top => top - height - gap;
  for (const y of [above(box.top), box.bottom + gap, above(strip.top), strip.bottom + gap]) {
    if (y < margin || y + height > innerHeight - margin) continue;
    if (y < box.bottom && y + height > box.top) continue;
    if (x < strip.right && x + width > strip.left && y < strip.bottom && y + height > strip.top) continue;
    return {x, y};
  }
  const side = box.left >= innerWidth - box.right ? box.left - width - gap : box.right + gap;
  const y = pointerY > innerHeight / 2 ? pointerY - height - 24 : pointerY + 24;
  return {x:clamp(side, innerWidth - width), y:clamp(y, innerHeight - height)};
}

export function mobilePlayer() {
  const find = selector => document.querySelector(selector);
  const {body} = document;
  const narrow = matchMedia('(max-width:920px)');
  const desktop = matchMedia('(min-width:921px) and (min-height:540px)');
  const dialog = find('#journey-dialog');
  const bar = find('.master-bar');
  const credit = find('.thinking-page > footer .hosting-credit');
  const footerSlot = document.createComment('site credits');
  credit?.before(footerSlot);
  const open = find('#journey-open');
  const form = find('#command-form');
  const controls = find('#menu-controls');
  const preferences = find('#notes-voice');
  const scene = find('#illustrated-scene');
  const home = find('#home');
  const homeLabel = home.textContent;
  const items = find('.collections');
  const room = find('#illustrated-room').previousElementSibling;
  const pack = find('#illustrated-inventory').previousElementSibling;
  const labels = [room.firstChild, pack.firstChild];
  const normal = labels.map(label => label.data);
  const positions = new Map();
  let panel, audio;
  const active = () => body.classList.contains('mobile-game');

  function counts(here, carrying) {
    items.style.setProperty('--here', itemColumns(here, carrying));
  }

  // Move the real controls with their event handlers and current state. Restore
  // them in the original positions on rotation, text play or return to the menu.
  function move(node, target) {
    const slot = document.createComment('mobile');
    node.before(slot);
    positions.set(node, slot);
    target.append(node);
  }

  function size() {
    if (!active()) return;
    const viewport = window.visualViewport;
    // Leave pinch zoom to the browser. Only follow the keyboard and browser bars.
    if (!viewport || viewport.scale === 1) {
      const height = Math.round(viewport?.height ?? innerHeight);
      body.style.setProperty('--game-height', height + 'px');
      body.style.setProperty('--game-top', (viewport?.offsetTop ?? 0) + 'px');
      body.classList.toggle('compact-game', height < 560);
    }
    const compact = body.classList.contains('compact-game');
    const inForm = compact && !form.hidden;
    if (inForm && open.parentNode !== form) form.prepend(open);
    else if (!inForm && open.parentNode === form) find('#mobile-art-title').after(open);
  }

  function update(voicePanel) {
    panel = voicePanel;
    const enabled = narrow.matches && body.classList.contains('illustrated');
    if (enabled !== active()) {
      body.classList.toggle('mobile-game', enabled);
      home.textContent = enabled ? 'Home' : homeLabel;
      dialog.close();
      find('#mobile-routes').hidden = !enabled;
      if (enabled) {
        find('#mobile-art-title').after(open);
        move(items, scene);
        move(find('#story-controls'), controls);
        move(bar, controls);
        // Keep the location, exits, task and puzzles together below all settings.
        move(find('#scene-contents'), dialog);
      } else {
        bar.append(open);
        for (const [node, slot] of positions) slot.replaceWith(node);
        positions.clear();
        body.classList.remove('compact-game');
        body.style.removeProperty('--game-height');
        body.style.removeProperty('--game-top');
      }
      labels[0].data = enabled ? 'Here' : normal[0];
      labels[1].data = enabled ? 'Carrying' : normal[1];
    }
    // Keep one set of inputs, including their listeners and current levels.
    // Stop, retry and playback status stay near the story.
    const playing = body.classList.contains('playing');
    audio ??= panel?.querySelector('.audio-option');
    if (audio) {
      const target = enabled ? preferences : playing && desktop.matches && !bar.hidden ? bar : panel;
      if (audio.parentNode !== target) target.prepend(audio);
      preferences.hidden = target !== preferences || audio.hidden;
    }
    // Site credits are optional. Keep the site's links and installed version.
    if (credit) {
      if (playing && !desktop.matches && !open.hidden && (enabled || !bar.hidden)) {
        if (dialog.lastElementChild !== credit) dialog.append(credit);
      } else if (credit.parentNode === dialog) footerSlot.after(credit);
    }
    size();
  }

  open.addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.addEventListener('close', size);
  dialog.addEventListener('click', event => {
    if (event.target.closest('.exit-action, #story-controls button')) dialog.close();
  }, true);
  narrow.addEventListener('change', () => update(panel));
  desktop.addEventListener('change', () => update(panel));
  window.addEventListener('resize', size);
  window.visualViewport?.addEventListener('resize', size);
  window.visualViewport?.addEventListener('scroll', size);
  return {active, counts, update};
}
