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

function disclosure(title) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = title;
  details.append(summary);
  return details;
}

export function mobilePlayer() {
  const find = selector => document.querySelector(selector);
  const {body} = document;
  const narrow = matchMedia('(max-width:920px)');
  const dialog = find('#journey-dialog');
  const open = find('#journey-open');
  const form = find('#command-form');
  const notes = find('#notes-content');
  const preferences = find('#notes-voice');
  const scene = find('#illustrated-scene');
  const home = find('#home');
  const homeLabel = home.textContent;
  const place = disclosure('Location and exits');
  const audio = disclosure('Audio options');
  open.textContent = 'Menu';
  open.setAttribute('aria-label', 'Game menu');
  find('#journey-title').textContent = 'Game menu';
  dialog.querySelector('.close-dialog').setAttribute('aria-label', 'Close game menu');
  preferences.before(place, audio);
  audio.append(preferences);
  const items = find('.collections');
  const room = find('#illustrated-room').previousElementSibling;
  const pack = find('#illustrated-inventory').previousElementSibling;
  const labels = [room.firstChild, pack.firstChild];
  const normal = labels.map(label => label.data);
  const positions = new Map();
  let panel, narration, here = 0, carrying = 0;
  const active = () => body.classList.contains('mobile-game');

  function counts(roomCount, packCount) {
    here = roomCount;
    carrying = packCount;
    items.style.setProperty('--here', itemColumns(here, carrying));
    labels[0].data = active() ? 'Here ' + here : normal[0];
    labels[1].data = active() ? 'Carrying ' + carrying : normal[1];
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
    if (narration) {
      if (compact && narration.parentNode !== preferences) preferences.prepend(narration);
      else if (!compact && narration.parentNode !== scene) open.before(narration);
    }
  }

  function update(voicePanel) {
    panel = voicePanel;
    const enabled = narrow.matches && body.classList.contains('illustrated');
    if (enabled !== active()) {
      body.classList.toggle('mobile-game', enabled);
      home.textContent = enabled ? 'Home' : homeLabel;
      open.hidden = !enabled;
      find('#mobile-routes').hidden = !enabled;
      if (enabled) {
        move(items, scene);
        move(find('#scene-contents'), place);
        for (const goal of place.querySelectorAll('.illustrated-objective')) move(goal, notes);
        move(find('#story-controls'), notes);
        move(find('.master-bar'), notes);
      } else {
        dialog.close();
        find('#mobile-art-title').after(open);
        for (const [node, slot] of positions) slot.replaceWith(node);
        positions.clear();
        narration = null;
        body.classList.remove('compact-game');
        body.style.removeProperty('--game-height');
        body.style.removeProperty('--game-top');
      }
      counts(here, carrying);
    }
    if (enabled) {
      audio.hidden = preferences.hidden = !panel || panel.hidden;
      if (panel) {
        narration ??= panel.querySelector('.reply-narration');
        for (const option of panel.querySelectorAll(':scope > label, :scope > small')) move(option, preferences);
      }
    }
    size();
  }

  open.addEventListener('click', () => {
    place.open = audio.open = false;
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('.exit-action, #story-controls button')) dialog.close();
  }, true);
  narrow.addEventListener('change', () => update(panel));
  window.addEventListener('resize', size);
  window.visualViewport?.addEventListener('resize', size);
  window.visualViewport?.addEventListener('scroll', size);
  return {active, counts, update};
}
