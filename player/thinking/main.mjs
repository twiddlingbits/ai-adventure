import { el, storyCard, publicCards, journeyAction, classicReplayToken, storyAddress, thinkingLink, resumeFromPicker } from "../shared/story-card.js";
import { revealEnding, voiceControls } from "./voice.mjs";
import { postAction, openingProblem } from "./requests.mjs";
import { mobilePlayer, routeButtons, useCaptionPosition } from "./mobile.mjs";
import { illustrationPlayer, itemSlots, videoThumbnail, replayPosition } from "./video.mjs";
// The loopback server serves native modules. Vite bundles the guest site.
const hosted = import.meta.env?.PROD;
const preview = import.meta.env?.MODE === 'toolkit';
// Only single-engine previews specify an engine. A combined menu loads both independently.
const singleEngine = document.documentElement.dataset.engine;
const storyLinks = document.documentElement.hasAttribute('data-story-links');
let linkedPage = storyLinks && location.pathname === '/thinking.html';
let linkedItem;
const catalogTitle = document.title;
const $ = (s) => document.querySelector(s);
const catalog = $('#catalog'), story = $('#story'), status = $('#status');
if (linkedPage) {
  catalog.classList.add('linked-story');
  const all = el('a','all-stories','← All adventures');
  all.href = '/#adventures';
  catalog.prepend(all);
}
const command = $('#command'), form = $('#command-form'), retryArea = $('#retry-area');
const confirmDialog = $('#confirm-dialog');
const storageKey = 'thinking-pending-request';
const modelKey = 'thinking-game-master';
const draftKey = 'thinking-gesture-draft';
let gestureDraft = null, draggedItem = null;
const master = $('#master-select');
const fast = $('#fast-mode');
fast.closest('label').hidden = preview;
const fastKey = 'thinking-fast-mode';
try { fast.checked = localStorage.getItem(fastKey) !== 'off'; } catch { fast.checked = true; }
fast.addEventListener('change', () => {
  try { localStorage.setItem(fastKey, fast.checked ? 'on' : 'off'); } catch { /* This tab still keeps the choice. */ }
});
let selectedModel = null;
let state = null, pending = null, busy = false, inStory = false, more = false;
let failedOpening = null;
let renderedRevision = null;
let voice;
const imageDialog = $('#image-dialog');
try { pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); gestureDraft = JSON.parse(sessionStorage.getItem(draftKey) || 'null'); if (pending && gestureDraft?.id === pending.id) command.value = gestureDraft.text; } catch { gestureDraft = null; }

function clearGestureDraft() { gestureDraft = null; try { sessionStorage.removeItem(draftKey); } catch {} }
function keepPending(value) {
  pending = value;
  if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
  else sessionStorage.removeItem(storageKey);
}
function rememberModel(value) {
  try { localStorage.setItem(modelKey, value); } catch { /* The current tab still keeps the selection. */ }
}
function syncModel() {
  if (pending?.fast !== undefined) fast.checked = pending.fast;
  const models = Array.isArray(state.models) ? state.models : [];
  const valid = (id) => models.some((model) => model.id === id);
  let saved = null;
  try { saved = localStorage.getItem(modelKey); } catch { /* Storage is optional. */ }
  const pendingModel = valid(pending?.model) ? pending.model : null;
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
const libraryFilter = hosted ? null : $('#library-filter');
let catalogIds, classicStories;
function visibleStories(stories,engine) {
  if (!libraryFilter || !catalogIds || libraryFilter.value === 'all') return stories;
  return stories.filter(item=>catalogIds[engine].includes(item.id) === (libraryFilter.value === 'catalog'));
}
libraryFilter?.addEventListener('change', () => {
  sessionStorage.setItem('library-filter',libraryFilter.value);
  if (state) renderCatalog();
});
function renderCatalog() {
  // Keep the single retry button (and its request) alive across card rebuilds.
  catalog.before(retryArea);
  const list = $('#catalog-list'); list.replaceChildren();
  const stories = linkedItem ? [linkedItem] : visibleStories(state.stories,'thinking');
  const retryStory = pending?.action === 'start' ? pending.story : failedOpening;
  $('#thinking-shelf').hidden = !stories.length;
  for (const item of stories) {
    const resume = journeyAction(item, state.game) === 'resume';
    const card = storyCard(item,'Thinking',resume,resume ? showStory : () => requestStart(item.id));
    if (resume) {
      const fresh = el('button','card-secondary','START A NEW JOURNEY');
      fresh.type = 'button';
      fresh.addEventListener('click', () => requestStart(item.id));
      card.querySelector('.card-copy').append(fresh);
    }
    if (!busy && item.id === retryStory) {
      const copy = card.querySelector('.card-copy');
      // After a confirmed failure the old journey is still safe to resume.
      copy.querySelector(resume ? '.card-secondary' : '.primary').replaceWith(retryArea);
    }
    list.append(card);
  }
  if (classicStories) renderClassic();
}

// The Classic server supplies its own saved journeys. Selecting one opens its
// client without touching the active Thinking session or its model preference.
if (hosted && !preview) {
  $('.fast-mode small').textContent = '2× site cost';
}

function showUnavailable(engine, retry) {
  const shelf = $('#' + engine + '-shelf');
  const title = engine === 'classic' ? 'Classic' : 'Thinking';
  const notice = el('div','shelf-problem');
  notice.setAttribute('data-nosnippet', '');
  const message = el('span','',title + ' adventures are temporarily unavailable.');
  message.setAttribute('role','status');
  const button = el('button','','Try again');
  button.type = 'button';
  button.setAttribute('aria-label','Try loading ' + title + ' adventures again');
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Trying…';
    await retry();
    shelf.querySelector('.shelf-problem button')?.focus();
  });
  notice.append(message,button);
  shelf.querySelector('.shelf-problem')?.remove();
  shelf.hidden = false;
  shelf.querySelector('h2').after(notice);
}

async function loadClassic() {
  const shelf = $('#classic-shelf'), list = $('#classic-list');
  classicStories = undefined;
  shelf.hidden = false;
  try {
    const response = await fetch('/api/classic',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'catalog'}),signal:AbortSignal.timeout(15000)});
    if (hosted && !preview && response.status === 401 && (await response.json()).error === 'A private tester invitation is required.') {
      const link = el('a','site-link','Enter the private Classic preview');
      link.href = '/classic.html?preview';
      shelf.querySelector('.shelf-problem')?.remove();
      list.replaceChildren(link);
      return;
    }
    if (!response.ok) throw Error('Classic unavailable');
    const {stories} = await response.json();
    shelf.querySelector('.shelf-problem')?.remove();
    classicStories = stories;
    renderClassic();
  } catch {
    showUnavailable('classic', loadClassic);
    if (list.querySelector('button, a')) list.replaceChildren();
    if (hosted && !preview) {
      try { await publicCards('classic', list); } catch { /* Keep the retry control. */ }
    }
  }
}
// Back can restore an old snapshot of the menu after Classic has saved a move.
window.addEventListener('pageshow', event => {
  if (!event.persisted || catalog.hidden || linkedPage || singleEngine === 'thinking') return;
  $('#classic-list').replaceChildren();
  void loadClassic();
});
function renderClassic() {
  const stories = visibleStories(classicStories,'classic');
  $('#classic-shelf').hidden = !stories.length;
  $('#classic-list').replaceChildren(...stories.map(item => {
    const action = journeyAction(item);
    const resume = action === 'resume';
    return storyCard(item,'Classic',resume,()=>{
      if (state && (busy || pending)) return;
      const open = () => {
        const replay = classicReplayToken(item);
        if (replay) sessionStorage.setItem('classic-replay',replay);
        else sessionStorage.removeItem('classic-replay');
        sessionStorage.setItem('thinking-home','1');
        location.assign(hosted ? storyAddress('classic', item.id) : '/classic?story=' + encodeURIComponent(item.id));
      };
      if (action === 'replay') {
        confirmReplacement('This will replace your completed Classic journey in ' + item.title + ' and its transcript.', open);
      } else open();
    });
  }));
}
const masterBar = $('.master-bar');
const mobile = mobilePlayer();
function measureMasterBar() {
  document.documentElement.style.setProperty('--bar-height', masterBar.offsetHeight + 'px');
}
new ResizeObserver(measureMasterBar).observe(masterBar);

// Hide only the cut-off part of a prose line at a desktop transcript edge.
// This does not change the scroll position or cover pictures and controls.
function keepTranscriptLinesWhole() {
  const stream = $('#story-stream');
  let clipped = [], frame = 0;
  const update = () => {
    frame = 0;
    for (const node of clipped) node.style.clipPath = '';
    clipped = [];
    if (getComputedStyle(stream).overflowY !== 'auto') return;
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
  if (hosted) return '/api/thinking?' + new URLSearchParams({story: state.game.story, file});
  return '/api/thinking/images/' + encodeURIComponent(state.game.story) + '/' + encodeURIComponent(file);
}
const media = illustrationPlayer(url => {
  if (inStory && !facingBack && state.game?.scene?.image && url === imageURL(state.game.scene.image))
    voice?.replayEvent();
});
function imageNode(file, name, className, source = null, slot = className) {
  const wrapper = el('div', 'picture ' + className);
  if (!file) {
    const button = el('button', 'picture-button picture-placeholder', '✳'); button.type = 'button';
    button.setAttribute('aria-label', 'View details for ' + name);
    button.addEventListener('click', () => openImage(null, name, source)); wrapper.append(button);
    return wrapper;
  }
  const button = el('button', 'picture-button'); button.type = 'button';
  button.setAttribute('aria-label', 'Enlarge ' + name);
  const enlarge = () => openImage(file, name, source, wrapper);
  button.addEventListener('click', enlarge);
  wrapper.append(button);
  const url = imageURL(file);
  const hasCaption = !!state.game.imageText?.[file];
  let inspect;
  if (hasCaption || source) {
    const label = hasCaption ? 'View description of ' : 'View details for ';
    inspect = el('button', 'picture-retry', label + name); inspect.type = 'button';
    inspect.addEventListener('click', enlarge);
  }
  if (file.endsWith('.webm')) {
    media.mount(slot, url, wrapper, button, inspect, state.game.loopStarts?.[file]);
    return wrapper;
  }
  const img = document.createElement('img'); img.alt = '';
  const fallback = el('div', 'picture-error'); fallback.hidden = true;
  fallback.append(el('span', '', 'Image unavailable. '));
  const retry = el('button', 'picture-retry', 'Try again'); retry.type = 'button';
  const load = () => { wrapper.classList.remove('loaded'); fallback.hidden = true; button.hidden = false; img.src = url; };
  img.addEventListener('load', () => {
    if (className === 'location-picture') wrapper.style.setProperty('--ratio', String(img.naturalWidth / img.naturalHeight));
    wrapper.classList.add('loaded');
  });
  retry.addEventListener('click', load);
  img.addEventListener('error', () => { button.hidden = true; fallback.hidden = false; });
  fallback.append(retry);
  if (inspect) fallback.append(inspect);
  button.append(img); wrapper.append(fallback);
  media.defer(img, load);
  return wrapper;
}
let restoreVideo;
function openImage(file, title, source = null, picture = null) {
  if (!state?.game || imageDialog.open) return;
  if (restoreVideo) clearViewer();
  const textItem = typeof source?.item === 'string';
  const canMove = !textItem && currentItem(source);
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
  const target = file ? {image:file} : {section:source.section, index:source.index ?? itemsIn(source.section).indexOf(source.item)};
  const subject = file ? 'description of ' + title : 'item name · ' + title;
  const handout = !source && state.game.history.some(turn => turn.handout === file);
  voice?.viewer($('#image-description'), target, handout ? 'handout' : subject);
  $('#image-close').setAttribute('aria-label', file ? 'Close illustration' : 'Close details');
  $('#image-description').textContent = file ? state.game.imageText?.[file] || ''
    : textItem ? 'You’re carrying this item.' : 'No illustration is available for this object.';
  $('#image-description').hidden = !$('#image-description').textContent;
  const view = $('#image-view'); view.replaceChildren();
  if (file?.endsWith('.webm')) {
    restoreVideo = media.enlarge(picture, view);
    imageDialog.showModal(); $('#image-close').focus();
    return;
  }
  const img = document.createElement('img'); img.alt = ''; const error = el('div', 'viewer-error'); error.hidden = true;
  error.append(el('span', '', 'Image unavailable. '));
  const retry = el('button', 'picture-retry', 'Try again'); retry.type = 'button';
  const load = () => { error.hidden = true; img.hidden = false; img.src = imageURL(file); };
  retry.addEventListener('click', load); img.addEventListener('error', () => { img.hidden = true; error.hidden = false; });
  error.append(retry); if (file) { view.append(img, error); load(); } imageDialog.showModal(); $('#image-close').focus();
}
for (const close of imageDialog.querySelectorAll('.close-image')) close.addEventListener('click', () => imageDialog.close());
$('#image-zoom').addEventListener('click', () => { const zoomed = $('#image-view').classList.toggle('zoomed'); $('#image-zoom').setAttribute('aria-pressed', String(zoomed)); $('#image-zoom').textContent = zoomed ? 'Fit to window' : 'Zoom in'; });
function clearViewer() {
  if (restoreVideo) {
    restoreVideo();
    // A clip can finish in the enlarged view without resizing on return.
    requestAnimationFrame(placeReplay);
  }
  restoreVideo = null;
  $('#image-view').replaceChildren();
  $('#image-description').textContent = '';
  media.discard();
}
imageDialog.addEventListener('close', () => { if (!imageDialog.open) clearViewer(); });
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
function openingWait() {
  const wait = el('span', 'opening-wait', 'The Game Master is setting the scene…');
  const lantern = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lantern.setAttribute('viewBox', '0 0 62 78');
  lantern.setAttribute('aria-hidden', 'true');
  for (const [fill, shape] of [
    ['none', 'M12 35C8 6 26 5 31 5s23 1 19 30'],
    ['#ffe496', 'M18 31 12 59Q12 68 31 68T50 59L44 31Z'],
    ['none', 'M17 32Q10 32 7 57T20 66M45 32Q52 32 55 57T42 66'],
    ['#a95e20', 'M12 32 19 26H43L50 32ZM18 26V20Q31 12 44 20V26ZM19 67H43L48 73H14Z'],
    ['#b14e0d', 'M31 37 34 47 43 50 34 53 31 63 28 53 19 50 28 47Z'],
  ]) {
    const path = document.createElementNS(lantern.namespaceURI, 'path');
    path.setAttribute('d', shape);
    path.setAttribute('fill', fill);
    lantern.append(path);
  }
  wait.prepend(lantern);
  return wait;
}
function doorIcon(onPicture = false) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', onPicture ? '0 0 36 40' : '0 0 24 32');
  svg.setAttribute('aria-hidden', 'true');
  const frame = document.createElementNS(svg.namespaceURI, 'path');
  if (onPicture) {
    frame.setAttribute('d', 'M6 34V15a10 10 0 0 1 20 0v19Z');
    svg.append(frame);
    return svg;
  }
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
    button.append(doorIcon(true));
    labelMarker(button, label, marker.x, marker.y);
    button.style.left = 'clamp(22px,' + marker.x + '%,100% - 22px)';
    button.style.top = 'clamp(22px,' + marker.y + '%,100% - 22px)';
  } else button.prepend(doorIcon());
  const revision = state.revision;
  button.addEventListener('click', () => {
    if (!canMakeMove() || state.revision !== revision) return;
    // A route label can include an obstacle. Quote it as a single destination.
    void sendNew('move', {text:'Go via ' + JSON.stringify(label)}, {gesture:true});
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
  void sendNew('move', {text}, {gesture:true});
}
function itemPicture(section, index) {
  return $('#illustrated-' + section).children[index].querySelector('.picture');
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
    if (!draggedItem && itemsIn('room')[index] === item) openImage(item.image,item.name,source,itemPicture('room', index));
  });
  return area;
}
const useDialog = $('#use-dialog');
$('#use-cancel').addEventListener('click', () => useDialog.close());
useDialog.addEventListener('close', () => { $('#use-targets').replaceChildren(); media.discard(); });
function chooseTarget(source) {
  if (!currentItem(source)) return;
  const list = $('#use-targets');
  list.replaceChildren();
  $('#use-title').textContent = 'Use ' + source.item.name + ' on…';
  for (const section of ['room','inventory']) {
    const targets = el('div');
    for (const [index,item] of itemsIn(section).entries()) {
      if (item === source.item) continue;
      const button = el('button');
      button.type = 'button';
      if (item.image?.endsWith('.webm')) {
        const frame = videoThumbnail(itemPicture(section, index).querySelector('video'));
        if (frame) button.append(frame);
      } else if (item.image) {
        const img = el('img');
        img.alt = '';
        media.defer(img, () => { img.src = imageURL(item.image); });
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
const transferPreview = el('span', 'transfer-preview');
transferPreview.setAttribute('aria-hidden', 'true');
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
  draggedItem?.figure.classList.remove('drag-source');
  transferPreview.remove();
  draggedItem = null;
  dragIcon.hidden = true;
  dragIcon.replaceChildren();
  document.body.classList.remove('dragging-item');
  clearTarget();
}
function previewTransfer(row) {
  if (highlighted === row) return;
  clearTarget();
  highlighted = row;
  row.classList.add('drop-active');
}
function previewUse(event, node, text) {
  if (highlighted !== node) {
    clearTarget();
    highlighted = node;
    node.classList.add('use-target');
    caption.textContent = text;
    caption.hidden = false;
  }
  const {x, y} = useCaptionPosition(node.getBoundingClientRect(), transferPreview.getBoundingClientRect(),
    caption.getBoundingClientRect(), window, event.clientY);
  caption.style.left = x + 'px';
  caption.style.top = y + 'px';
}

// A tile or a painted object uses the same public name. Only the empty
// space and the transfer strip in the other collection request Pick up or Drop.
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
    if (event.type === 'dragover') {
      event.dataTransfer.dropEffect = item ? 'link' : 'move';
      if (item) previewUse(event, tile, useText(draggedItem,item));
      else previewTransfer(row);
    } else {
      const text = item ? useText(draggedItem,item) : transferText(draggedItem);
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

function illustratedItems(target, entries, section, nextSlot) {
  target.replaceChildren();
  if (!entries.length) { target.append(el('p', 'illustrated-empty', 'Nothing yet')); return; }
  entries.forEach((item,index) => {
    const source = {section,item};
    const figure = el('div', 'illustrated-item');
    figure.dataset.index = index;
    figure.draggable = canMakeMove();
    figure.addEventListener('dragstart', event => {
      if (!currentItem(source) || !event.dataTransfer) { event.preventDefault(); return; }
      draggedItem = {...source, figure};
      figure.classList.add('drag-source');
      event.dataTransfer.effectAllowed = 'linkMove';
      event.dataTransfer.setData('text/plain', '');
      event.dataTransfer.setDragImage(dragAnchor, 0, 0);
      dragIcon.replaceChildren(img?.naturalWidth ? img.cloneNode() : videoThumbnail(picture.querySelector('video')) ?? '✳');
      const pickingUp = section === 'room';
      const destination = pickingUp ? $('#illustrated-inventory') : $('#illustrated-room');
      transferPreview.textContent = pickingUp ? 'Pick up' : 'Drop here';
      destination.previousElementSibling.append(transferPreview);
      document.body.classList.add('dragging-item');
    });
    figure.addEventListener('dragend', endDrag);
    const picture = imageNode(item.image, item.name, 'item-picture', source, nextSlot(item.image));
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
const replayLayout = new ResizeObserver(() => requestAnimationFrame(placeReplay));
function placeReplay() {
  const picture = $('#location-picture .location-picture');
  if (!picture?.querySelector('.video-replay:not([hidden])')) return;
  const targets = [...picture.querySelectorAll('.exit-marker, .painted-object')];
  const position = replayPosition(picture.getBoundingClientRect(), targets.map(t => t.getBoundingClientRect()));
  if (picture.dataset.replay !== position) picture.dataset.replay = position;
}
function renderPainting(scene) {
  const container = $('#location-picture');
  const {reverse} = state.game;
  if (!reverse) facingBack = false;
  const mount = container.querySelector('.painting') ?? el('div', 'painting');
  if (!mount.isConnected) container.append(mount);
  container.querySelector('.view-divider')?.remove();
  const turn = reverse && el('button','turn-around','Turn around');
  function paint() {
    replayLayout.disconnect();
    const view = facingBack ? reverse : state.game;
    media.retainFront(facingBack ? imageURL(scene.image) : null);
    const image = facingBack ? reverse.image : scene.image;
    $('#mobile-routes').replaceChildren(...routeButtons(scene.exits, view.exitMarkers, exitControl));
    if (turn) turn.setAttribute('aria-pressed',String(facingBack));
    const name = scene.location + (facingBack ? ' (reverse view)' : '');
    // Keep the movie in place. Rebuild every action against the new revision.
    let picture = mount.firstElementChild;
    const url = imageURL(image);
    if (picture?.dataset.url !== url || picture.dataset.name !== name) {
      picture = imageNode(image, name, 'location-picture');
      picture.dataset.url = url;
      picture.dataset.name = name;
      mount.replaceChildren(picture);
    } else {
      for (const action of picture.querySelectorAll('.exit-marker, .painted-object')) action.remove();
    }
    for (const marker of view.exitMarkers ?? []) {
      if (!marker.handout) picture.append(exitControl(marker.exit,marker));
    }
    for (const target of view.objectTargets ?? []) {
      picture.append(paintedObject(scene.visibleObjects[target.index],target));
    }
    const replay = picture.querySelector('.video-replay');
    if (replay) {
      replayLayout.observe(picture);
      replayLayout.observe(replay);
    }
    media.discard();
  }
  if (!scene.image) {
    $('#mobile-routes').replaceChildren(...routeButtons(scene.exits, [], exitControl));
    mount.replaceChildren(el('div', 'location-placeholder', scene.location));
    return;
  }
  if (turn) {
    const divider = el('div','view-divider');
    turn.type = 'button';
    turn.addEventListener('click', () => {
      facingBack = !facingBack;
      paint();
    });
    divider.append(turn);
    container.append(divider);
  }
  paint();
}
const puzzleList = $('#solved-puzzles'), puzzlesOpen = $('#puzzles-open');
const puzzleDialog = $('#puzzles-dialog');
function fitPuzzleList() {
  const pane = $('#scene-contents');
  // The phone menu is closed while new solves arrive. Its puzzle list
  // always shows the last three, independent of the location disclosure.
  if (!mobile.active() && !puzzleList.offsetWidth) return;
  const count = puzzleList.childElementCount;
  // In a single column, keep the story close. In the two-page view, show
  // everything that fits without adding a scrollbar to the scene.
  puzzleList.classList.remove('recent-only');
  puzzleList.start = 1;
  const compact = count > 3 && (mobile.active() || getComputedStyle(pane).overflowY !== 'auto' || pane.scrollHeight > pane.clientHeight);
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
function renderScene(scene, illustrated) {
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
  const painting = $('#location-picture'), room = $('#illustrated-room'), inventory = $('#illustrated-inventory');
  painting.hidden = room.parentElement.hidden = !illustrated;
  inventory.classList.toggle('illustrated-items', illustrated);
  if (illustrated) {
    renderPainting(scene);
    const nextSlot = itemSlots();
    illustratedItems(room, scene.visibleObjects, 'room', nextSlot);
    illustratedItems(inventory, scene.inventory, 'inventory', nextSlot);
    mobile.counts(scene.visibleObjects.length, scene.inventory.length);
  } else {
    // Text scenes have inventory names and prose, without a separate list of nearby objects.
    painting.replaceChildren();
    room.replaceChildren();
    const list = el('ul', 'carried-items');
    scene.inventory.forEach((name, index) => {
      const item = el('li', '', name);
      if (voice?.canPlay({section:'inventory', index})) {
        const details = el('button', 'item-details', name);
        details.type = 'button';
        details.setAttribute('aria-haspopup', 'dialog');
        details.setAttribute('aria-label', 'View details for ' + name);
        details.addEventListener('click', () => openImage(null, name, {section:'inventory', item:name, index}));
        item.replaceChildren(details);
      }
      list.append(item);
    });
    inventory.replaceChildren(scene.inventory.length ? list : el('p', 'illustrated-empty', 'Nothing yet'));
  }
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
  const assistant = preview && document.documentElement.dataset.gm === 'assistant';
  const message = el('p', 'reply thinking', assistant ? 'Waiting for your coding assistant' : 'The Game Master is thinking');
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
  media.retainFront(null);
  replayLayout.disconnect();
  if (!state.game || !inStory) {
    for (const id of ['#location-picture', '#illustrated-room', '#illustrated-inventory', '#transcript']) $(id).replaceChildren();
    facingBack = false;
    return;
  }
  const game = state.game, ended = game.outcome !== 'playing';
  const illustrated = game.theme === 'journal' || game.theme === 'storybook';
  document.body.dataset.illustrationTheme = illustrated ? game.theme : '';
  document.body.dataset.story = illustrated ? game.story : '';
  renderScene(game.scene, illustrated);
  const title = state.stories.find(item => item.id === game.story)?.title || 'Your adventure';
  $('#illustrated-title').textContent = title;
  $('#mobile-art-title').textContent = illustrated ? game.scene.location : title;
  $('#mobile-art-title').setAttribute('aria-hidden', String(!illustrated));
  $('#view-latest').textContent = game.history.length ? 'Go to the latest move ↓' : 'Go to the story ↓';
  const transcript = $('#transcript'); transcript.replaceChildren();
  const opening = el('div', 'opening'); opening.append(el('p', 'scene-label', '✳  THE STORY BEGINS'), el('p', 'opening-text', game.opening)); transcript.append(opening);
  voice?.attach(opening, {reply:0}, 'opening');
  game.history.forEach((turn, index) => {
    const row = turnRow(index, turn.text, narration(turn.reply));
    voice?.attach(row.lastElementChild, {reply:index + 1}, 'GM reply ' + (index + 1));
    if (illustrated && (turn.handout || turn.examined)) {
      // Historical pictures are read-only, even if the item is still nearby.
      const picture = turn.handout
        ? imageNode(turn.handout, 'Discovery', 'handout-picture', null, 'turn' + index)
        : imageNode(turn.examined.image, turn.examined.name, 'examined-picture', null, 'turn' + index);
      if (turn.handout) {
        voice?.attach(picture, {image:turn.handout}, 'handout from move ' + (index + 1));
        for (const marker of game.exitMarkers ?? []) {
          if (marker.handout === turn.handout) picture.append(exitControl(marker.exit, marker));
        }
      }
      row.lastElementChild.append(picture);
    }
    transcript.append(row);
  });
  $('#ending').hidden = !ended;
  $('#ending-label').dataset.outcome = game.outcome;
  $('#ending-label').textContent = game.outcome === 'won' ? 'VICTORY' : 'DEFEAT';
  $('#ending-title').textContent = game.outcome === 'won' ? 'Your journey is complete' : 'Your journey ends here';
  form.hidden = ended; $('#story-controls').hidden = ended; $('#ending-options').hidden = !more; $('#ending-more').setAttribute('aria-expanded', String(more));
  $('#undo').disabled = !game.canUndo; $('#ending-undo').disabled = !game.canUndo;
}
function render() {
  if (!state) return;
  if (renderedRevision !== null && state.revision !== renderedRevision) {
    imageDialog.close();
    clearViewer();
    useDialog.close();
    puzzleDialog.close();
    endDrag();
  }
  // Keep the last accepted pictures in place while a move is in flight.
  const unchangedWhileWaiting = busy && renderedRevision === state.revision;
  renderedRevision = state.revision;
  syncModel();
  if (state.game?.voice || state.game?.effects) voice ??= voiceControls(form, $('.story-layout'));
  voice?.view(inStory ? state : null, busy || !!pending);
  if (!unchangedWhileWaiting) {
    renderStory();
    media.discard();
  }
  catalog.hidden = inStory && !!state.game; story.hidden = !inStory || !state.game;
  if (storyLinks && !story.hidden) {
    const address = storyAddress('thinking', state.game.story);
    if (location.pathname + location.search + location.hash !== address) history.replaceState(null, '', address);
  }
  const title = story.hidden ? linkedItem?.title : $('#illustrated-title').textContent;
  document.title = title ? title + (preview ? ' · Local preview' : ' · ' + catalogTitle.split(/ [·|] /)[0]) : catalogTitle;
  masterBar.hidden = preview || (story.hidden && (hosted || !state.stories.length));
  if (!hosted) master.labels[0].textContent = story.hidden ? 'THINKING GAME MASTER' : 'GAME MASTER';
  if (!catalog.hidden) renderCatalog();
  if (story.hidden) document.body.dataset.illustrationTheme = '';
  document.body.classList.toggle('playing', !story.hidden);
  document.body.classList.toggle('illustrated', !!document.body.dataset.illustrationTheme);
  mobile.update(voice?.panel);
  if (!unchangedWhileWaiting) fitPuzzleList();
  retryArea.hidden = busy || !(pending || failedOpening);
  if (!retryArea.hidden) {
    const opening = pending?.action === 'start' ? pending.story : failedOpening;
    const retryId = opening || state.game?.story;
    const retryTitle = state.stories.find(item => item.id === retryId)?.title;
    $('#retry').textContent = retryTitle ? 'Try again · ' + retryTitle : 'Try again';
    retryArea.querySelector('p').textContent = status.textContent || (opening ? openingProblem() : 'We couldn’t confirm that request. Retry it to check the result.');
    status.textContent = '';
  }
  const waiting = busy && pending?.action === 'move';
  $('#scene-progress').hidden = !waiting || gestureDraft?.id !== pending?.id;
  form.setAttribute('aria-busy', String(waiting));
  $('#progress').textContent = '';
  $('#send').textContent = waiting ? '•••' : 'SEND';
  const locked = busy || !!pending;
  for (const node of document.querySelectorAll('button, input')) node.disabled = locked;
  for (const exit of document.querySelectorAll('.exit-action')) exit.disabled = !canMakeMove();
  for (const control of imageDialog.querySelectorAll('.close-image, #image-zoom')) control.disabled = false;
  $('#retry').disabled = retryArea.hidden;
  master.disabled = locked || !selectedModel;
  document.querySelectorAll('.close-dialog').forEach((node) => { node.disabled = false; });
  if (!locked && state.game) { $('#undo').disabled = !state.game.canUndo; $('#ending-undo').disabled = !state.game.canUndo; }
  if (state.game?.paused) {
    command.disabled = true;
    $('#send').disabled = true;
    $('#progress').textContent = 'A charge could not be verified. This story is paused. Start again to play a new game.';
  }
  // Leave the sibling status region live while the opening is being prepared.
  catalog.setAttribute('aria-busy', String(busy));
  story.setAttribute('aria-busy', String(busy));
}
function showNewReply(action) {
  const stream = $('#story-stream');
  if (getComputedStyle(stream).overflowY !== 'auto') return;
  if (action === 'start') {
    stream.scrollTop = 0;
    $('#scene-contents').scrollTop = 0;
    return;
  }
  const last = $('#transcript').lastElementChild;
  // Start long replies at the player's command so they can read the answer in order.
  stream.scrollTop += last.getBoundingClientRect().top - stream.getBoundingClientRect().top;
  if (state.game.outcome !== 'playing') {
    last.tabIndex = -1;
    last.focus({preventScroll:true});
  }
}
function focusStory() {
  // The bar was hidden in the catalog. Its first resize notification arrives after this scroll.
  measureMasterBar();
  $('#illustrated-title').focus({preventScroll:true});
  story.scrollIntoView({block:'start'});
}
function showStory() {
  if (!state?.game || pending || busy) return;
  failedOpening = null;
  catalog.before(retryArea);
  sessionStorage.removeItem('thinking-home');
  inStory = true; more = false; status.textContent = ''; render();
  if (state.game.outcome !== 'playing') $('#ending-title').focus();
  else focusStory();
}
function resetCatalog() {
  if (storyLinks) history.replaceState(null, '', '/');
  if (linkedPage) {
    linkedPage = false;
    linkedItem = undefined;
    catalog.classList.remove('linked-story');
    catalog.querySelector('.all-stories').remove();
    if (singleEngine !== 'thinking') void loadClassic();
  }
  inStory = false; more = false;
}
function showHome() {
  if (pending || busy) return;
  resetCatalog();
  render();
  $('#catalog-title').setAttribute('tabindex', '-1');
  $('#catalog-title').focus();
}
function beginStory(id) {
  if (pending || busy) return;
  void sendNew('start', {story:id});
}
function requestStart(id) {
  if (pending || busy) return;
  if (!state.game) { beginStory(id); return; }
  const journey = state.game.outcome === 'won' ? 'completed' : 'current';
  const title = state.stories.find(item => item.id === state.game.story)?.title;
  const message = 'This will replace your ' + journey + ' Thinking journey in ' + title + ' and its transcript.';
  confirmReplacement(message + (hosted ? '' : ' Earlier playtest logs will remain on this computer.'), () => beginStory(id));
}
function confirmReplacement(message, proceed) {
  $('#confirm-message').textContent = message;
  confirmDialog.returnValue = '';
  confirmDialog.addEventListener('close', () => {
    if (confirmDialog.returnValue === 'start') proceed();
  }, {once:true});
  confirmDialog.showModal();
}
async function load({message = ''} = {}) {
  busy = true; render();
  try {
    const response = await fetch('/api/thinking', {cache:'no-store', signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('load');
    state = await response.json();
    $('#thinking-shelf .shelf-problem')?.remove();
    if (libraryFilter) {
      catalogIds = state.catalogIds;
      libraryFilter.parentElement.hidden = !catalogIds;
      libraryFilter.value = sessionStorage.getItem('library-filter') || 'all';
      if (!libraryFilter.value) libraryFilter.value = 'all';
    }
    if (pending && pending.revision !== state.revision) { keepPending(null); clearGestureDraft(); }
    if (linkedPage) {
      const link = thinkingLink(location.search, state, pending);
      if (!link) {
        status.textContent = 'That Thinking adventure is unavailable. Choose another story.';
        sessionStorage.setItem('thinking-home','1');
        resetCatalog();
        return;
      }
      linkedItem = link.item;
      inStory = link.resume;
      history.replaceState(null, '', storyAddress('thinking', linkedItem.id));
    } else if (location.hash === '#adventures') {
      sessionStorage.setItem('thinking-home','1');
      history.replaceState(null,'','/');
      inStory = false;
    } else {
      inStory = resumeFromPicker({
        game:state.game, storyLinks, inStory,
        homeSelected:!storyLinks && sessionStorage.getItem('thinking-home'),
      });
    }
    status.textContent = state.incompatible ? 'The adventure has changed. Start a new journey to continue.' : message;
  } catch {
    if (inStory && state?.game) {
      status.textContent = 'Couldn’t reload your adventure. Please try again.';
      return;
    }
    status.textContent = '';
    showUnavailable('thinking', () => load());
    if (hosted && !preview && !state && !linkedPage) {
      try { await publicCards('thinking', $('#catalog-list')); }
      catch { /* Leave the retry button available. */ }
    }
  }
  finally {
    busy = false;
    render();
    if (pending) $('#retry').focus();
    else if (inStory && state?.game?.history.length) {
      showNewReply('resume');
      revealEnding();
    }
  }
}
async function sendNew(action, extra = {}, options = {}) {
  if (busy || pending || !state) return;
  failedOpening = null;
  const payload = {id:crypto.randomUUID(), revision:state.revision, action, ...extra};
  if (action === 'start' || action === 'move') {
    payload.model = selectedModel;
    payload.fast = !preview && fast.checked;
  }
  if (options.gesture) { gestureDraft = {id:payload.id, text:command.value}; try { sessionStorage.setItem(draftKey, JSON.stringify(gestureDraft)); } catch {} }
  keepPending(payload); await sendPending(true);
}
async function sendPending(autoplay = false) {
  if (!pending || busy) return;
  const previous = state;
  endDrag();
  const starting = pending.action === 'start';
  busy = true;
  // The selected card may be several screens below the catalog's live region.
  // Replacing its contents with a result or error also removes the overlay.
  status.textContent = '';
  if (starting) status.append(openingWait());
  render();
  if (pending.action === 'move' && state.game) showPendingMove(pending.text);
  let completed = false, completedAction = null;
  try {
    const data = await postAction(pending, state.model);
    if (data.error) {
      const error = data.error;
      if (error === 'stale' || error === 'expired') {
        keepPending(null); clearGestureDraft(); busy = false; await load({message: error === 'stale' ? 'This journey changed. Showing its latest state.' : 'This session expired. Showing the current journeys.'}); return;
      }
      if (error === 'unverified') {
        const message = starting ? 'The model charge could not be verified. No new journey was saved.'
          : 'Play paused because the model charge could not be verified.';
        keepPending(null); clearGestureDraft(); busy = false; await load({message}); return;
      }
      if (['budget','invalid','limit','failed'].includes(error)) {
        const next = gestureDraft?.id === pending.id ? 'Try the action again.' : 'Edit your move or send it again.';
        if (starting && error === 'failed') failedOpening = pending.story;
        keepPending(null);
        clearGestureDraft();
        status.textContent = ({
          failed:starting ? openingProblem(error)
            : 'The Game Master couldn’t finish that move. Nothing changed. ' + next,
          budget: hosted ? 'The Game Master is taking a break. Your progress is saved. Try again later.'
            : 'This request would exceed the local spending limit.' + (fast.checked ? ' Turning off Fast mode may help.' : ''),
          invalid:'That request could not be accepted.',
          limit:'This journey has reached its move limit.',
        })[error];
      } else status.textContent = starting ? openingProblem(error)
        : error === 'busy' ? 'A request is still in progress. Retry the same request shortly.'
        : 'Connection interrupted. Retry the same request to check its result.';
      return;
    }
    const action = pending.action, restoredDraft = gestureDraft?.id === pending.id ? gestureDraft.text : null; keepPending(null); clearGestureDraft(); state = data; inStory = !!state.game; more = false; sessionStorage.removeItem('thinking-home');
    status.textContent = action === 'undo' ? 'Last change undone.' : '';
    if (action === 'move') command.value = restoredDraft ?? '';
    if (action === 'start') {
      command.value = '';
      // A new journey can open on the same illustration as the old one.
      facingBack = false;
      $('#location-picture').replaceChildren();
      media.retainFront(null);
      media.discard();
    }
    completed = true; completedAction = action;
  } finally {
    busy = false;
    const previousVideo = $('#location-picture video');
    render();
    if (!retryArea.hidden) {
      $('#retry').focus({preventScroll:true});
      retryArea.scrollIntoView({block:'nearest'});
    } else if (completed && state?.game) {
      if (state.game.outcome !== 'playing') $('#ending-title').focus({preventScroll:true});
      else if (completedAction === 'start') focusStory();
      else if (!mobile.active()) command.focus();
    } else if (status.textContent) status.scrollIntoView({block:'nearest'});
    if (completed && state.game && inStory) {
      if (completedAction !== 'start' && !form.hidden && !mobile.active()) form.scrollIntoView({block:'nearest'});
      showNewReply(completedAction);
      const locationVideo = $('#location-picture video');
      const intro = !facingBack && locationVideo !== previousVideo ? media.intro(locationVideo) : undefined;
      const reading = (autoplay || (completedAction === 'start' && !state.game.history.length))
        && voice?.autoplay(completedAction, previous, state, intro);
      if (!reading) revealEnding();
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
form.addEventListener('submit', (event) => { event.preventDefault(); const text = command.value.trim(); if (!text || text.length > 1000) return; void sendNew('move', {text}); });
$('#retry').addEventListener('click', () => failedOpening ? beginStory(failedOpening) : void sendPending());
for (const id of ['#undo','#ending-undo']) $(id).addEventListener('click', () => void sendNew('undo'));
for (const id of ['#restart','#ending-restart']) $(id).addEventListener('click', () => requestStart(state.game.story));
for (const id of ['#home','#ending-home']) $(id).addEventListener('click', () => { sessionStorage.setItem('thinking-home','1'); showHome(); });
$('#ending-more').addEventListener('click', () => {
  more = !more;
  $('#ending-more').setAttribute('aria-expanded', String(more));
  $('#ending-options').hidden = !more;
  if (more) $('#ending-options').scrollIntoView({block:'nearest'});
});
$('#confirm-start').addEventListener('click', () => confirmDialog.close('start'));
document.querySelectorAll('.close-dialog').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
if (singleEngine !== 'thinking' && !linkedPage) {
  if (sessionStorage.getItem('classic-start-error')) {
    sessionStorage.removeItem('classic-start-error');
    status.textContent = 'That Classic adventure couldn’t open. Choose a story to try again.';
  }
  void loadClassic();
}
if (singleEngine === 'classic') $('#thinking-shelf').hidden = true;
else void load({message:status.textContent});
