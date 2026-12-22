const $ = (s) => document.querySelector(s);
const catalog = $('#catalog'), story = $('#story'), status = $('#status');
const command = $('#command'), form = $('#command-form'), retryArea = $('#retry-area');
const confirmDialog = $('#confirm-dialog'), helpDialog = $('#help-dialog');
const storageKey = 'thinking-pending-request';
const modelKey = 'thinking-game-master';
const draftKey = 'thinking-gesture-draft';
let gestureDraft = null, draggedItem = null;
const master = $('#master-select');
const fast = $('#fast-mode');
const fastKey = 'thinking-fast-mode';
try { fast.checked = localStorage.getItem(fastKey) !== 'off'; } catch { fast.checked = true; }
fast.addEventListener('change', () => {
  try { localStorage.setItem(fastKey, fast.checked ? 'on' : 'off'); } catch { /* This tab still keeps the choice. */ }
});
let selectedModel = null;
let state = null, pending = null, busy = false, inStory = false, selectedStory = null, more = false;
let renderedRevision = null;
const imageDialog = $('#image-dialog');
try { pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); gestureDraft = JSON.parse(sessionStorage.getItem(draftKey) || 'null'); if (pending && gestureDraft?.id === pending.id) command.value = gestureDraft.text; } catch { gestureDraft = null; }

function clearGestureDraft() { gestureDraft = null; try { sessionStorage.removeItem(draftKey); } catch {} }
function keepPending(value) {
  pending = value;
  if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
  else sessionStorage.removeItem(storageKey);
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function rememberModel(value) {
  try { localStorage.setItem(modelKey, value); } catch { /* The current tab still keeps the selection. */ }
}
function syncModel() {
  if (pending?.action === 'move') fast.checked = pending.fast ?? true;
  const models = Array.isArray(state.models) ? state.models : [];
  const valid = (id) => models.some((model) => model.id === id);
  let saved = null;
  try { saved = localStorage.getItem(modelKey); } catch { /* Storage is optional. */ }
  const pendingModel = pending?.action === 'move' && valid(pending.model) ? pending.model : null;
  const choice = pendingModel || (valid(selectedModel) && selectedModel) || (valid(saved) && saved) || (valid(state.model) && state.model) || models[0]?.id || '';
  selectedModel = choice;
  if (pendingModel) rememberModel(pendingModel);
  const signature = JSON.stringify(models);
  if (master.dataset.models !== signature) {
    master.replaceChildren();
    for (const model of models) {
      const option = document.createElement('option'); option.value = model.id; option.textContent = model.label; master.append(option);
    }
    master.dataset.models = signature;
  }
  master.value = choice;
}
master.addEventListener('change', () => {
  if (busy || pending || !state?.models?.some((model) => model.id === master.value)) { syncModel(); return; }
  selectedModel = master.value; rememberModel(selectedModel);
});
function storyCard(item,mode,resume,open) {
  const card = el('article','story-card');
  card.dataset.theme = item.id;
  const image = el('img','card-art');
  image.alt = '';
  image.loading = 'lazy';
  image.src = item.cover ? '/covers/' + encodeURIComponent(item.cover) : '/shared/lantern.svg';
  const copy = el('div','card-copy');
  const start = el('button','primary',resume ? 'RESUME JOURNEY ↗' : 'BEGIN THE STORY ↗');
  start.type = 'button';
  start.setAttribute('aria-label',(resume ? 'Resume ' : 'Begin ') + item.title + ' · ' + mode);
  start.addEventListener('click',open);
  copy.append(el('p','card-kicker','A ' + mode + ' adventure' + (item.duration ? ' · ' + item.duration : '')),
    el('h3','',item.title),el('p','card-description',item.description));
  if (item.saved) copy.append(el('p','card-note','Saved at ' + item.saved.location));
  if (item.updated) copy.append(el('p','card-note','This adventure changed. Starting it replaces your previous journey.'));
  copy.append(start);
  card.append(image,copy);
  return card;
}
function renderCatalog() {
  const list = $('#catalog-list'); list.replaceChildren();
  for (const item of state.stories) {
    const resume = state.game?.story === item.id;
    const card = storyCard(item,'Thinking',resume,resume ? showStory : () => requestStart(item.id));
    if (resume) {
      const fresh = el('button','card-secondary','START A NEW JOURNEY');
      fresh.type = 'button';
      fresh.addEventListener('click', () => requestStart(item.id));
      card.querySelector('.card-copy').append(fresh);
    }
    list.append(card);
  }
}

// The Classic server supplies its own saved journeys. Selecting one opens its
// client without touching the active Thinking session or its model preference.
const playerName = $('#classic-name');
playerName.addEventListener('input',()=>playerName.setCustomValidity(''));
async function loadClassic(covers) {
  const shelf = $('#classic-shelf'), list = $('#classic-list');
  shelf.hidden = false;
  try {
    const response = await fetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'catalog'})});
    if (!response.ok) throw Error('Classic unavailable');
    const {stories} = await response.json();
    list.replaceChildren(...stories.map(item => storyCard({
      ...item,cover:covers[item.id],description:item.premise,
    },'Classic',!!item.saved,()=>{
      if (busy || pending) return;
      if (!item.saved && /[\x00-\x1f\x7f]/.test(playerName.value)) {
        playerName.setCustomValidity('Please use a name without control characters.');
        playerName.reportValidity();
        return;
      }
      const name = playerName.value.trim();
      if (!item.saved && name) sessionStorage.setItem('classic-player-name',name);
      sessionStorage.setItem('thinking-home','1');
      location.assign('/classic?story='+encodeURIComponent(item.id));
    })));
  } catch {
    const retry = el('button','primary','Retry loading Classic');
    retry.addEventListener('click',()=>loadClassic(covers));
    list.replaceChildren(retry);
  }
}
const mobileScene = $('#mobile-scene');
new ResizeObserver(([entry]) => {
  document.documentElement.style.setProperty('--bar-height', entry.target.offsetHeight + 'px');
}).observe($('.master-bar'));
document.addEventListener('focusin', event => {
  if (mobileScene.open && !mobileScene.contains(event.target)) mobileScene.open = false;
});

// Hide only the cut-off part of a prose line at a desktop transcript edge.
// This does not change the scroll position or cover pictures and controls.
function keepTranscriptLinesWhole() {
  const stream = $('#story-stream');
  let clipped = [], frame = 0;
  const update = () => {
    frame = 0;
    for (const node of clipped) node.style.clipPath = '';
    clipped = [];
    if (!document.body.classList.contains('illustrated') || getComputedStyle(stream).overflowY !== 'auto') return;
    const bounds = stream.getBoundingClientRect();
    const top = bounds.top + stream.clientTop, bottom = top + stream.clientHeight;
    for (const node of stream.querySelectorAll('#illustrated-title, #transcript p, #transcript .turn-number, #ending-label, #ending-title')) {
      const box = node.getBoundingClientRect();
      if (box.bottom <= top || box.top >= bottom || (box.top >= top && box.bottom <= bottom)) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const lines = [];
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height) continue;
        const line = lines.find(item => rect.top < item.bottom && rect.bottom > item.top);
        if (line) { line.top = Math.min(line.top, rect.top); line.bottom = Math.max(line.bottom, rect.bottom); }
        else lines.push({top:rect.top, bottom:rect.bottom});
      }
      const first = lines.find(line => line.top < top && line.bottom > top);
      const last = lines.find(line => line.top < bottom && line.bottom > bottom);
      if (!first && !last) continue;
      const insetTop = first ? Math.max(0, first.bottom - box.top + 1) : 0;
      const insetBottom = last ? Math.max(0, box.bottom - last.top + 1) : 0;
      node.style.clipPath = `inset(${insetTop}px 0 ${insetBottom}px 0)`;
      clipped.push(node);
    }
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  stream.addEventListener('scroll', schedule, {passive:true});
  stream.addEventListener('load', schedule, true);
  window.addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(stream);
  new MutationObserver(schedule).observe(stream, {childList:true, subtree:true, characterData:true});
  document.fonts?.ready.then(schedule);
}
keepTranscriptLinesWhole();

function narration(text) {
  const line = el('p', 'reply');
  // Only paired bold markers in the narrator's prose. All text stays inert.
  const parts = text.split(/\*\*([^*\n]+)\*\*/g);
  parts.forEach((part,i) => line.append(i % 2 ? el('strong', '', part) : part));
  return line;
}

function imageURL(file) {
  return '/api/thinking/images/' + encodeURIComponent(state.game.story) + '/' + encodeURIComponent(file);
}
function imageNode(file, name, className = '', source = null) {
  const wrapper = el('div', 'picture ' + className);
  if (!file) {
    const button = el('button', 'picture-button picture-placeholder', '✳'); button.type = 'button';
    button.setAttribute('aria-label', 'View details for ' + name);
    button.addEventListener('click', () => openImage(null, name, source)); wrapper.append(button); return wrapper;
  }
  const button = el('button', 'picture-button'); button.type = 'button';
  button.setAttribute('aria-label', 'Enlarge ' + name);
  const img = document.createElement('img'); img.alt = '';
  const fallback = el('div', 'picture-error'); fallback.hidden = true;
  fallback.append(el('span', '', 'Image unavailable. '));
  const retry = el('button', 'picture-retry', 'Try again'); retry.type = 'button';
  const load = () => { wrapper.classList.remove('loaded'); fallback.hidden = true; button.hidden = false; img.src = imageURL(file); };
  img.addEventListener('load', () => wrapper.classList.add('loaded'));
  retry.addEventListener('click', load);
  img.addEventListener('error', () => { button.hidden = true; fallback.hidden = false; });
  fallback.append(retry);
  const inspect = el('button', 'picture-retry', 'View description of ' + name); inspect.type = 'button';
  inspect.addEventListener('click', () => openImage(file, name, source));
  fallback.append(inspect);
  button.append(img); wrapper.append(button, fallback);
  button.addEventListener('click', () => openImage(file, name, source));
  load(); return wrapper;
}
function openImage(file, title, source = null) {
  if (!state?.game || imageDialog.open) return;
  const canMove = currentItem(source);
  const examine = $('#image-examine');
  examine.hidden = !canMove;
  examine.textContent = 'EXAMINE ' + title;
  examine.onclick = canMove ? () => {
    imageDialog.close();
    if (currentItem(source)) submitItem('Examine ' + title);
  } : null;
  const action = $('#image-action'); action.hidden = !canMove;
  action.textContent = source?.section === 'room' ? 'PICK UP ' + title : 'DROP ' + title;
  action.onclick = canMove ? () => { imageDialog.close(); if (currentItem(source)) submitItem(transferText(source)); } : null;
  const use = $('#image-use');
  use.hidden = !canMove || itemsIn('room').length + itemsIn('inventory').length < 2;
  use.onclick = use.hidden ? null : () => chooseTarget(source);
  const zoom = $('#image-zoom'); zoom.hidden = !file; zoom.setAttribute('aria-pressed', 'false'); zoom.textContent = 'Zoom in';
  $('#image-view').classList.remove('zoomed');
  $('#image-title').textContent = title;
  $('#image-description').textContent = file ? state.game.imageText?.[file] || '' : 'No illustration is available for this object.';
  const view = $('#image-view'); view.replaceChildren();
  const img = document.createElement('img'); img.alt = ''; const error = el('div', 'viewer-error'); error.hidden = true;
  error.append(el('span', '', 'Image unavailable. '));
  const retry = el('button', 'picture-retry', 'Try again'); retry.type = 'button';
  const load = () => { error.hidden = true; img.hidden = false; img.src = imageURL(file); };
  retry.addEventListener('click', load); img.addEventListener('error', () => { img.hidden = true; error.hidden = false; });
  error.append(retry); if (file) { view.append(img, error); load(); } imageDialog.showModal(); $('#image-close').focus();
}
$('#image-close').addEventListener('click', () => imageDialog.close());
$('#image-zoom').addEventListener('click', () => { const zoomed = $('#image-view').classList.toggle('zoomed'); $('#image-zoom').setAttribute('aria-pressed', String(zoomed)); $('#image-zoom').textContent = zoomed ? 'Fit to window' : 'Zoom in'; });
imageDialog.addEventListener('close', () => { $('#image-view').replaceChildren(); $('#image-description').textContent = ''; });
function canMakeMove() {
  return inStory && !busy && !pending && state?.game?.outcome === 'playing' && !state.game.paused;
}
function labelMarker(button, text, x, y) {
  const caption = el('span', 'painting-label', text);
  caption.setAttribute('aria-hidden', 'true');
  button.append(caption);
  if (x <= 35) button.classList.add('label-left');
  if (x >= 65) button.classList.add('label-right');
  if (y <= 30) button.classList.add('label-below');
}
function doorIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 32');
  svg.setAttribute('aria-hidden', 'true');
  const frame = document.createElementNS(svg.namespaceURI, 'path');
  frame.setAttribute('d', 'M4 29V11a8 8 0 0 1 16 0v18 M4 29h16');
  const door = document.createElementNS(svg.namespaceURI, 'path');
  door.setAttribute('d', 'M7 28V11a5 5 0 0 1 8-4v19z M12.5 18h.1');
  svg.append(frame, door);
  return svg;
}
function exitControl(label, marker) {
  const button = el('button', 'exit-action', marker ? '' : label);
  button.type = 'button';
  button.disabled = !canMakeMove();
  if (marker) {
    button.classList.add('exit-marker');
    button.setAttribute('aria-label', 'Go through this exit. ' + label);
    button.append(doorIcon());
    labelMarker(button, label, marker.x, marker.y);
    button.style.left = 'clamp(22px,' + marker.x + '%,100% - 22px)';
    button.style.top = 'clamp(22px,' + marker.y + '%,100% - 22px)';
  } else if (state.game.theme) button.prepend(doorIcon());
  const revision = state.revision;
  button.addEventListener('click', () => {
    if (!canMakeMove() || state.revision !== revision) return;
    mobileScene.open = false;
    // A route label can include an obstacle. Quote it as a single destination.
    void sendNew('move', {text:'Go via ' + JSON.stringify(label), model:selectedModel}, {gesture:true});
  });
  return button;
}
// Only the public scene is needed. Object references expire when the scene changes.
function itemsIn(section) {
  const scene = state?.game?.scene;
  return (section === 'room' ? scene?.visibleObjects : scene?.inventory) ?? [];
}
function currentItem(source) {
  return source && canMakeMove() && itemsIn(source.section).includes(source.item);
}
function transferText(source) {
  // "Take the gate" can mean travel. Both pickup gestures ask for the object.
  return source.section === 'room' ? 'Pick up ' + JSON.stringify(source.item.name) : 'Drop ' + source.item.name;
}
function useText(source, target) {
  return 'Use ' + source.item.name + ' on ' + target.name;
}
function submitItem(text) {
  void sendNew('move', {text, model:selectedModel}, {gesture:true});
}
function paintedObject(item, {index,x,y,width,height}) {
  const area = el('button','painted-object');
  area.type = 'button';
  area.dataset.index = index;
  Object.assign(area.style,{left:x+'%',top:y+'%',width:width+'%',height:height+'%'});
  const source = {section:'room',item};
  const text = 'View ' + item.name;
  area.setAttribute('aria-label',text);
  area.setAttribute('aria-haspopup','dialog');
  labelMarker(area,text,x+width/2,y);
  area.addEventListener('click', () => {
    if (!draggedItem && itemsIn('room').includes(item)) openImage(item.image,item.name,source);
  });
  return area;
}
const useDialog = $('#use-dialog');
$('#use-cancel').addEventListener('click', () => useDialog.close());
useDialog.addEventListener('close', () => $('#use-targets').replaceChildren());
function chooseTarget(source) {
  if (!currentItem(source)) return;
  const list = $('#use-targets');
  list.replaceChildren();
  $('#use-title').textContent = 'Use ' + source.item.name + ' on…';
  for (const section of ['room','inventory']) {
    const targets = el('div');
    for (const item of itemsIn(section)) {
      if (item === source.item) continue;
      const button = el('button');
      button.type = 'button';
      if (item.image) {
        const img = el('img');
        img.alt = '';
        img.src = imageURL(item.image);
        img.addEventListener('error', () => img.remove());
        button.append(img);
      }
      button.append(el('span','',item.name));
      button.addEventListener('click', () => {
        if (!useDialog.open || !currentItem(source) || !itemsIn(section).includes(item)) return;
        useDialog.close();
        submitItem(useText(source, item));
      });
      targets.append(button);
    }
    if (!targets.childElementCount) continue;
    const group = el('section');
    group.append(el('h3','',section === 'room' ? 'This location' : 'You’re carrying'), targets);
    list.append(group);
  }
  imageDialog.close();
  useDialog.showModal();
  useDialog.scrollTop = 0;
}

const caption = $('#drag-caption');
let highlighted = null;
// Keep the browser from dragging a second copy of the entire inventory tile.
const dragAnchor = el('span', 'drag-anchor');
const dragIcon = el('span', 'drag-icon');
dragIcon.hidden = true;
dragIcon.setAttribute('aria-hidden', 'true');
document.body.append(dragAnchor, dragIcon);
document.addEventListener('dragover', event => {
  dragIcon.hidden = !draggedItem || !!highlighted;
  if (dragIcon.hidden) return;
  const size = dragIcon.offsetWidth, gap = 14;
  const offset = (pos, limit) => pos + gap + size < limit ? pos + gap : pos - gap - size;
  dragIcon.style.left = offset(event.clientX, innerWidth) + 'px';
  dragIcon.style.top = offset(event.clientY, innerHeight) + 'px';
});
function clearTarget() {
  highlighted?.classList.remove('use-target','drop-active');
  highlighted = null;
  caption.hidden = true;
}
function endDrag() {
  draggedItem = null;
  dragIcon.hidden = true;
  dragIcon.replaceChildren();
  document.body.classList.remove('dragging-item');
  clearTarget();
}
function previewDrop(event, node, text, using) {
  if (highlighted !== node) {
    clearTarget();
    highlighted = node;
    node.classList.add(using ? 'use-target' : 'drop-active');
    caption.textContent = text;
    caption.hidden = false;
  }
  // Anchor the command to the target, leaving its picture and reticle clear.
  const box = node.getBoundingClientRect();
  const width = caption.offsetWidth, height = caption.offsetHeight;
  const gap = 12, margin = 8;
  let x = box.left + (box.width - width)/2, y = box.top - height - gap;
  if (y < margin) {
    if (box.bottom + gap + height <= innerHeight - margin) y = box.bottom + gap;
    else {
      x = box.left >= innerWidth - box.right ? box.left - width - gap : box.right + gap;
      y = event.clientY > innerHeight/2 ? event.clientY - height - 24 : event.clientY + 24;
    }
  }
  caption.style.left = Math.max(margin, Math.min(x,innerWidth - width - margin)) + 'px';
  caption.style.top = Math.max(margin, Math.min(y,innerHeight - height - margin)) + 'px';
}

// A tile or a painted object uses the same public name. Only the empty
// space in a collection can request Pick up or Drop.
function registerDrops(row, section, allowTransfer) {
  function handleDrop(event) {
    if (!currentItem(draggedItem)) return;
    const tile = event.target.closest('.illustrated-item, .painted-object');
    const item = tile && itemsIn(section)[tile.dataset.index];
    if (tile ? !item || item === draggedItem.item : !allowTransfer || section === draggedItem.section) {
      clearTarget();
      return;
    }
    event.preventDefault();
    const text = item ? useText(draggedItem,item) : transferText(draggedItem);
    if (event.type === 'dragover') {
      event.dataTransfer.dropEffect = item ? 'link' : 'move';
      previewDrop(event, tile || row, text, !!item);
    } else {
      endDrag();
      submitItem(text);
    }
  }
  row.addEventListener('dragover', handleDrop);
  row.addEventListener('drop', handleDrop);
  row.addEventListener('dragleave', event => {
    if (highlighted && row.contains(highlighted) && !row.contains(event.relatedTarget)) clearTarget();
  });
}
for (const section of ['room','inventory']) {
  registerDrops($('#illustrated-' + section).parentElement, section, true);
}
registerDrops($('#location-picture'), 'room', false);

function illustratedItems(target, entries, section) {
  target.replaceChildren();
  if (!entries.length) { target.append(el('p', 'illustrated-empty', 'Nothing yet')); return; }
  entries.forEach((item,index) => {
    const source = {section,item};
    const figure = el('div', 'illustrated-item');
    figure.dataset.index = index;
    figure.draggable = canMakeMove();
    figure.addEventListener('dragstart', event => {
      if (!currentItem(source) || !event.dataTransfer) { event.preventDefault(); return; }
      draggedItem = source;
      event.dataTransfer.effectAllowed = 'linkMove';
      event.dataTransfer.setData('text/plain', '');
      event.dataTransfer.setDragImage(dragAnchor, 0, 0);
      dragIcon.replaceChildren(img?.naturalWidth ? img.cloneNode() : '✳');
      document.body.classList.add('dragging-item');
    });
    figure.addEventListener('dragend', endDrag);
    const picture = imageNode(item.image, item.name, 'item-picture', source);
    const img = picture.querySelector('img');
    if (img) img.draggable = false;
    const button = picture.querySelector('.picture-button');
    button.setAttribute('aria-haspopup','dialog');
    button.append(el('span','item-name',item.name));
    figure.append(picture);
    target.append(figure);
  });
}
// Turning around is a local reading preference. Repaint only the illustration
// so the transcript, pending draft and keyboard focus stay in place.
let facingBack = false;
function renderPainting(scene) {
  const container = $('#location-picture');
  const {reverse} = state.game;
  if (!reverse) facingBack = false;
  const mount = el('div', 'painting');
  container.replaceChildren(mount);
  const turn = el('button','turn-around','Turn around');
  function paint() {
    const view = facingBack ? reverse : state.game;
    const image = facingBack ? reverse.image : scene.image;
    turn.setAttribute('aria-pressed',String(facingBack));
    const picture = imageNode(image, scene.location + (facingBack ? ' (reverse view)' : ''), 'location-picture');
    for (const marker of view.exitMarkers ?? []) {
      if (!marker.handout) picture.append(exitControl(marker.exit,marker));
    }
    for (const target of view.objectTargets ?? []) {
      picture.append(paintedObject(scene.visibleObjects[target.index],target));
    }
    mount.replaceChildren(picture);
  }
  if (!scene.image) {
    mount.append(el('div', 'location-placeholder', scene.location));
    return;
  }
  if (reverse) {
    const divider = el('div','view-divider');
    turn.type = 'button';
    turn.addEventListener('click', () => { facingBack = !facingBack; paint(); });
    divider.append(turn);
    container.append(divider);
  }
  paint();
}
const puzzleList = $('#solved-puzzles'), puzzlesOpen = $('#puzzles-open');
const puzzleDialog = $('#puzzles-dialog');
function fitPuzzleList() {
  const pane = $('#scene-contents');
  if (!puzzleList.offsetWidth) return;
  const count = puzzleList.childElementCount;
  // In a single column, keep the story close. In the two-page view, show
  // everything that fits without adding a scrollbar to the scene.
  puzzleList.classList.remove('recent-only');
  puzzleList.start = 1;
  const compact = count > 3 && (getComputedStyle(pane).overflowY !== 'auto' || pane.scrollHeight > pane.clientHeight);
  if (compact) {
    puzzleList.start = count - 2;
    puzzleList.classList.add('recent-only');
  }
  puzzlesOpen.hidden = !compact;
}
new ResizeObserver(fitPuzzleList).observe($('#scene-contents'));
puzzleDialog.addEventListener('close', () => $('#puzzle-history').replaceChildren());
puzzlesOpen.addEventListener('click', () => {
  const history = $('#puzzle-history');
  history.replaceChildren(...Array.from(puzzleList.children, item => item.cloneNode(true)));
  puzzleDialog.showModal();
  history.scrollTop = 0;
});
function renderIllustrated(scene) {
  const panel = $('#illustrated-scene'); panel.hidden = !scene;
  if (!scene) return;
  if ($('#illustrated-location').textContent !== scene.location) {
    $('#scene-contents').scrollTop = 0;
    facingBack = false;
  }
  $('#illustrated-location').textContent = scene.location;
  $('#illustrated-description').textContent = scene.description;
  $('#illustrated-exits').replaceChildren(...(scene.exits.length ? scene.exits.map(label => exitControl(label)) : ['No known exits']));
  $('#illustrated-objective').textContent = scene.objective;
  const goals = $('#illustrated-optional'); goals.replaceChildren();
  for (const goal of scene.optionalObjectives) goals.append(el('li', '', goal));
  const solved = state.game.history.flatMap(turn => turn.newlySolved ?? []);
  $('#puzzle-progress').hidden = !solved.length;
  puzzleList.replaceChildren(...solved.map(label => el('li', '', label)));
  puzzlesOpen.textContent = 'View all ' + solved.length;
  renderPainting(scene);
  illustratedItems($('#illustrated-room'), scene.visibleObjects, 'room');
  illustratedItems($('#illustrated-inventory'), scene.inventory, 'inventory');
}
function renderScene(scene) {
  const desktop = $('#scene-panel'), mobile = $('#mobile-scene');
  desktop.hidden = mobile.hidden = !scene;
  if (!scene) return;
  $('#scene-panel').scrollTop = 0;
  $('#scene-location').textContent = scene.location;
  $('#mobile-location').textContent = scene.location;
  $('#scene-description').textContent = scene.description;
  const populate = (target, includeDescription) => {
    target.replaceChildren();
    if (includeDescription) target.append(el('h2', '', scene.location), el('p', 'scene-description', scene.description));
    const sections = [
      ['EXITS', scene.exits], ['CARRYING', scene.inventory],
      ['OBJECTIVE', scene.objective ? [scene.objective] : []], ['OPTIONAL GOALS', scene.optionalObjectives]
    ];
    for (const [label, values] of sections) {
      if (label === 'OPTIONAL GOALS' && !values.length) continue;
      const section = el('section', 'scene-section');
      section.append(el('h3', '', label));
      if (values.length) {
        const list = el('ul', 'scene-list');
        for (const value of values) {
          const entry = el('li');
          entry.append(values === scene.exits ? exitControl(value) : value);
          list.append(entry);
        }
        section.append(list);
      } else section.append(el('p', 'scene-empty', label === 'CARRYING' ? 'Nothing' : 'None'));
      target.append(section);
    }
  };
  populate($('#scene-details'), false); populate($('#mobile-scene-details'), true);
}
function turnRow(index, text, reply) {
  const row = el('article', 'turn');
  const num = el('span', 'turn-number', String(index + 1).padStart(2, '0'));
  const content = el('div', 'turn-content');
  content.append(el('p', 'player-line', '›  ' + text), reply);
  row.append(num, content);
  return row;
}
function showPendingMove(text) {
  const message = el('p', 'reply thinking', 'The Game Master is thinking');
  const dots = el('span', 'thinking-dots');
  dots.setAttribute('aria-hidden','true');
  dots.append(el('span'), el('span'), el('span'));
  message.append(dots);
  const row = turnRow(state.game.history.length, text, message);
  row.classList.add('pending-turn');
  $('#transcript').append(row);
  // This temporary row is replaced by the saved history on success or failure.
  requestAnimationFrame(() => {
    if (row.isConnected) message.scrollIntoView({block:'nearest'});
  });
}
function renderStory() {
  if (!state.game) return;
  const game = state.game, ended = game.outcome !== 'playing';
  const illustrated = game.theme === 'journal' || game.theme === 'storybook';
  document.body.dataset.illustrationTheme = illustrated ? game.theme : '';
  document.body.dataset.story = illustrated ? game.story : '';
  $('#story-art').hidden = illustrated;
  if (illustrated) { $('#scene-panel').hidden = true; mobileScene.hidden = true; renderIllustrated(game.scene); }
  else { $('#illustrated-scene').hidden = true; renderScene(game.scene); }
  const item = state.stories.find((x) => x.id === game.story);
  $('#story-title').textContent = item?.title || 'Your adventure';
  $('#illustrated-title').textContent = item?.title || 'Your adventure';
  $('#mobile-art-title').textContent = item?.title || 'Your adventure';
  $('#illustrated-title').hidden = !illustrated;
  $('#story-art').dataset.theme = game.story;
  $('#view-latest').textContent = game.history.length ? 'Go to the latest move ↓' : 'Go to the story ↓';
  const transcript = $('#transcript'); transcript.replaceChildren();
  const opening = el('div', 'opening'); opening.append(el('p', 'scene-label', '✳  THE STORY BEGINS'), el('p', 'opening-text', game.opening)); transcript.append(opening);
  game.history.forEach((turn, index) => {
    const row = turnRow(index, turn.text, narration(turn.reply));
    if (illustrated && turn.handout) {
      const picture = imageNode(turn.handout, 'Discovery', 'handout-picture');
      for (const marker of game.exitMarkers ?? []) {
        if (marker.handout === turn.handout) picture.append(exitControl(marker.exit, marker));
      }
      row.lastElementChild.append(picture);
    }
    transcript.append(row);
  });
  $('#ending').hidden = !ended;
  $('#ending-label').textContent = game.outcome === 'won' ? 'VICTORY' : 'DEFEAT';
  $('#ending-title').textContent = game.outcome === 'won' ? 'Your journey is complete' : 'Your journey ends here';
  form.hidden = ended; $('#story-controls').hidden = ended; $('#ending-options').hidden = !more; $('#ending-more').setAttribute('aria-expanded', String(more));
  $('#undo').disabled = !game.canUndo; $('#ending-undo').disabled = !game.canUndo;
}
function render() {
  if (!state) return;
  if (renderedRevision !== null && state.revision !== renderedRevision) {
    imageDialog.close();
    useDialog.close();
    puzzleDialog.close();
    endDrag();
  }
  // Keep the last accepted pictures in place while a move is in flight.
  const unchangedWhileWaiting = busy && renderedRevision === state.revision;
  renderedRevision = state.revision;
  syncModel();
  if (!unchangedWhileWaiting) renderStory();
  catalog.hidden = inStory && !!state.game; story.hidden = !inStory || !state.game;
  $('.master-bar').hidden = story.hidden;
  if (!catalog.hidden) renderCatalog();
  if (story.hidden) document.body.dataset.illustrationTheme = '';
  document.body.classList.toggle('illustrated', !!document.body.dataset.illustrationTheme);
  if (!unchangedWhileWaiting) fitPuzzleList();
  retryArea.hidden = !pending || busy;
  if (!retryArea.hidden) {
    retryArea.querySelector('p').textContent = status.textContent || 'We couldn’t confirm that request. Retry it to check the result.';
    status.textContent = '';
  }
  const waiting = busy && pending?.action === 'move';
  $('#scene-progress').hidden = !waiting || gestureDraft?.id !== pending?.id;
  form.setAttribute('aria-busy', String(waiting));
  $('#progress').textContent = '';
  $('#send').textContent = waiting ? '•••' : 'SEND ↗';
  const locked = busy || !!pending;
  for (const node of document.querySelectorAll('button, input')) node.disabled = locked;
  for (const exit of document.querySelectorAll('.exit-action')) exit.disabled = !canMakeMove();
  $('#image-close').disabled = false;
  $('#image-zoom').disabled = false;
  $('#retry').disabled = busy || !pending;
  master.disabled = locked || !selectedModel;
  $('#help-open').disabled = busy;
  document.querySelectorAll('.close-dialog').forEach((node) => { node.disabled = false; });
  if (!locked && state.game) { $('#undo').disabled = !state.game.canUndo; $('#ending-undo').disabled = !state.game.canUndo; }
  if (state.game?.paused) {
    command.disabled = true;
    $('#send').disabled = true;
    $('#progress').textContent = 'A charge could not be verified. This story is paused. Start again to play a new game.';
  }
  document.body.setAttribute('aria-busy', String(busy));
}
function showNewReply(action) {
  const stream = $('#story-stream');
  if (!state.game.theme || getComputedStyle(stream).overflowY !== 'auto') return;
  if (action === 'start') {
    stream.scrollTop = 0;
    $('#scene-contents').scrollTop = 0;
    return;
  }
  const last = $('#transcript').lastElementChild;
  // If an illustrated reply is taller than the pane, start at the player's
  // command so they can read the answer before scrolling down to the picture.
  stream.scrollTop += last.getBoundingClientRect().top - stream.getBoundingClientRect().top;
  if (state.game.outcome !== 'playing') {
    last.tabIndex = -1;
    last.focus({preventScroll:true});
  }
}
function showStory() { if (!state?.game || pending || busy) return; sessionStorage.removeItem('thinking-home'); inStory = true; more = false; status.textContent = ''; render(); if (state.game.outcome !== 'playing') $('#ending-title').focus(); else if (state.game.theme) { $('#illustrated-title').focus({preventScroll:true}); story.scrollIntoView({block:'start'}); } else command.focus(); }
function showHome() { if (pending || busy) return; inStory = false; more = false; render(); $('#catalog-title').setAttribute('tabindex', '-1'); $('#catalog-title').focus(); }
function requestStart(id) {
  if (pending || busy) return;
  if (!state.game) { void sendNew('start', {story:id}); return; }
  selectedStory = id; $('#confirm-message').textContent = 'This will replace your active journey. Earlier playtest logs will remain on this computer.'; confirmDialog.showModal();
}
async function load({message = ''} = {}) {
  busy = true; render();
  try {
    const response = await fetch('/api/thinking', {cache:'no-store'});
    if (!response.ok) throw new Error('load');
    state = await response.json();
    if (state.classicCovers) void loadClassic(state.classicCovers);
    if (location.hash === '#adventures') {
      sessionStorage.setItem('thinking-home','1');
      history.replaceState(null,'','/');
    }
    if (sessionStorage.getItem('classic-start-error')) {
      sessionStorage.removeItem('classic-start-error');
      message = 'That Classic adventure couldn’t open. Choose a story to try again.';
    }
    if (!state.game) inStory = false;
    else if (!sessionStorage.getItem('thinking-home')) inStory = true;
    status.textContent = state.incompatible ? 'The adventure has changed. The previous playtest is on file. Start a new journey to continue.' : message;
    if (pending && pending.revision !== state.revision) { keepPending(null); clearGestureDraft(); }
  } catch { status.textContent = 'Could not connect to the local story service. Refresh to try again.'; $('#catalog-list').replaceChildren(el('p', 'load-error', status.textContent)); }
  finally { busy = false; render(); if (pending) $('#retry').focus(); else if (inStory && state?.game?.history.length) showNewReply('resume'); }
}
async function sendNew(action, extra = {}, options = {}) {
  if (busy || pending || !state) return;
  const payload = {id:crypto.randomUUID(), revision:state.revision, action, ...extra};
  if (action === 'move') payload.fast = fast.checked;
  if (options.gesture) { gestureDraft = {id:payload.id, text:command.value}; try { sessionStorage.setItem(draftKey, JSON.stringify(gestureDraft)); } catch {} }
  keepPending(payload); await sendPending();
}
async function sendPending() {
  if (!pending || busy) return;
  endDrag();
  busy = true; status.textContent = ''; render();
  if (pending.action === 'move' && state.game) showPendingMove(pending.text);
  let completed = false, completedAction = null;
  try {
    const response = await fetch('/api/thinking', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(pending)});
    const data = await response.json();
    if (!response.ok || data.error) {
      const error = data.error;
      if (error === 'stale' || error === 'expired') {
        keepPending(null); clearGestureDraft(); busy = false; await load({message: error === 'stale' ? 'This journey changed. Showing its latest state.' : 'This session expired. Showing the current journeys.'}); return;
      }
      if (error === 'unverified') {
        keepPending(null); clearGestureDraft(); busy = false; await load({message:'Play paused because the model charge could not be verified.'}); return;
      }
      if (['budget','invalid','limit','failed'].includes(error)) {
        const next = gestureDraft?.id === pending.id ? 'Try the action again.' : 'Edit your move or send it again.';
        keepPending(null);
        clearGestureDraft();
        status.textContent = ({
          failed:'The Game Master couldn’t finish that move. Nothing changed. ' + next,
          budget:'This request would exceed the local spending limit.' + (fast.checked ? ' Turning off Fast mode may help.' : ''),
          invalid:'That request could not be accepted.',
          limit:'This journey has reached its move limit.',
        })[error];
      } else status.textContent = error === 'busy' ? 'A request is still in progress. Retry the same request shortly.' : 'We couldn’t confirm the result. Retry the same request.';
      return;
    }
    const action = pending.action, restoredDraft = gestureDraft?.id === pending.id ? gestureDraft.text : null; keepPending(null); clearGestureDraft(); state = data; inStory = !!state.game; more = false; sessionStorage.removeItem('thinking-home');
    status.textContent = action === 'undo' ? 'Last change undone.' : action === 'start' ? 'A new journey begins.' : '';
    if (action === 'move') command.value = restoredDraft ?? '';
    if (action === 'start') command.value = '';
    completed = true; completedAction = action;
  } catch { status.textContent = 'Connection interrupted. Retry the same request to check its result.'; }
  finally { busy = false; render(); if (pending) $('#retry').focus(); else if (completed && state?.game) { if (state.game.outcome !== 'playing') $('#ending-title').focus(); else if (completedAction === 'start' && state.game.theme) { $('#illustrated-title').focus({preventScroll:true}); story.scrollIntoView({block:'start'}); } else command.focus(); }
    if (pending) retryArea.scrollIntoView({block:'nearest'});
    else if (status.textContent && !completed) status.scrollIntoView({block:'nearest'});
    if (completed && state.game && inStory) {
      if (completedAction !== 'start' && !form.hidden) form.scrollIntoView({block:'nearest'});
      showNewReply(completedAction);
    }
  }
}
$('#view-scene').addEventListener('click', () => {
  const panel = $('#illustrated-scene');
  panel.focus({preventScroll:true});
  panel.scrollIntoView({block:'start'});
});
$('#view-latest').addEventListener('click', () => {
  const latest = $('#transcript').lastElementChild;
  latest.tabIndex = -1;
  latest.focus({preventScroll:true});
  latest.scrollIntoView({block:'start'});
});
form.addEventListener('submit', (event) => { event.preventDefault(); const text = command.value.trim(); if (!text || text.length > 1000) return; void sendNew('move', {text, model:selectedModel}); });
$('#retry').addEventListener('click', () => void sendPending());
for (const id of ['#undo','#ending-undo']) $(id).addEventListener('click', () => void sendNew('undo'));
for (const id of ['#restart','#ending-restart']) $(id).addEventListener('click', () => requestStart(state.game.story));
for (const id of ['#home','#ending-home']) $(id).addEventListener('click', () => { sessionStorage.setItem('thinking-home','1'); showHome(); });
$('#ending-more').addEventListener('click', () => { more = !more; render(); });
$('#confirm-start').addEventListener('click', () => { const id = selectedStory; confirmDialog.close(); void sendNew('start', {story:id}); });
$('#help-open').addEventListener('click', () => helpDialog.showModal());
document.querySelectorAll('.close-dialog').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
void load();
