const $ = (s) => document.querySelector(s);
const catalog = $('#catalog'), story = $('#story'), status = $('#status');
const command = $('#command'), form = $('#command-form'), retryArea = $('#retry-area');
const confirmDialog = $('#confirm-dialog'), helpDialog = $('#help-dialog');
const storageKey = 'thinking-pending-request';
const modelKey = 'thinking-game-master';
const master = $('#master-select');
let selectedModel = null;
let state = null, pending = null, busy = false, inStory = false, selectedStory = null, more = false;
let renderedRevision = null;
const imageDialog = $('#image-dialog');
try { pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch { sessionStorage.removeItem(storageKey); }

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
function renderCatalog() {
  const list = $('#catalog-list'); list.replaceChildren();
  for (const item of state.stories) {
    const card = el('article', 'story-card'); card.dataset.theme = item.id;
    const image = el('div', 'card-art'); image.setAttribute('aria-hidden', 'true');
    const copy = el('div', 'card-copy');
    copy.append(el('p', 'card-kicker', '✳  THINKING ADVENTURE'), el('h2', '', item.title), el('p', 'card-description', item.description));
    const isCurrent = state.game?.story === item.id;
    if (isCurrent) {
      const resume = el('button', 'primary', 'RESUME JOURNEY ↗'); resume.type = 'button'; resume.addEventListener('click', () => showStory()); copy.append(resume);
      const fresh = el('button', 'card-secondary', 'START A NEW JOURNEY'); fresh.type = 'button'; fresh.addEventListener('click', () => requestStart(item.id)); copy.append(fresh);
    } else {
      const start = el('button', 'primary', 'BEGIN THE STORY ↗'); start.type = 'button'; start.addEventListener('click', () => requestStart(item.id)); copy.append(start);
    }
    card.append(image, copy); list.append(card);
  }
}
const mobileScene = $('#mobile-scene');
new ResizeObserver(([entry]) => {
  document.documentElement.style.setProperty('--bar-height', entry.target.offsetHeight + 'px');
}).observe($('.master-bar'));
document.addEventListener('focusin', event => {
  if (mobileScene.open && !mobileScene.contains(event.target)) mobileScene.open = false;
});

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
function imageNode(file, name, className = '') {
  const wrapper = el('div', 'picture ' + className);
  if (!file) { wrapper.append(el('span', 'picture-placeholder', '✳')); return wrapper; }
  const button = el('button', 'picture-button'); button.type = 'button';
  button.setAttribute('aria-label', 'Enlarge ' + name);
  const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy';
  const fallback = el('div', 'picture-error'); fallback.hidden = true;
  fallback.append(el('span', '', 'Image unavailable. '));
  const retry = el('button', 'picture-retry', 'Try again'); retry.type = 'button';
  const load = () => { fallback.hidden = true; button.hidden = false; img.src = imageURL(file); };
  retry.addEventListener('click', load);
  img.addEventListener('error', () => { button.hidden = true; fallback.hidden = false; });
  fallback.append(retry); button.append(img); wrapper.append(button, fallback);
  button.addEventListener('click', () => openImage(file, name));
  load(); return wrapper;
}
function openImage(file, title) {
  if (!state?.game || !file) return;
  $('#image-title').textContent = title;
  $('#image-description').textContent = state.game.imageText?.[file] || '';
  const view = $('#image-view'); view.replaceChildren();
  const img = document.createElement('img'); img.alt = ''; const error = el('div', 'viewer-error'); error.hidden = true;
  error.append(el('span', '', 'Image unavailable. '));
  const retry = el('button', 'picture-retry', 'Try again'); retry.type = 'button';
  const load = () => { error.hidden = true; img.hidden = false; img.src = imageURL(file); };
  retry.addEventListener('click', load); img.addEventListener('error', () => { img.hidden = true; error.hidden = false; });
  error.append(retry); view.append(img, error); load(); imageDialog.showModal(); $('#image-close').focus();
}
$('#image-close').addEventListener('click', () => imageDialog.close());
imageDialog.addEventListener('close', () => { $('#image-view').replaceChildren(); $('#image-description').textContent = ''; });
function illustratedItems(target, entries) {
  target.replaceChildren();
  if (!entries.length) { target.append(el('p', 'illustrated-empty', 'Nothing yet')); return; }
  for (const item of entries) {
    const figure = el('div', 'illustrated-item');
    figure.append(imageNode(item.image, item.name, 'item-picture'), el('p', 'item-name', item.name));
    target.append(figure);
  }
}
function renderIllustrated(scene) {
  const panel = $('#illustrated-scene'); panel.hidden = !scene;
  if (!scene) return;
  $('#illustrated-location').textContent = scene.location;
  $('#illustrated-description').textContent = scene.description;
  $('#illustrated-exits').textContent = scene.exits.length ? scene.exits.join(' · ') : 'No known exits';
  $('#illustrated-objective').textContent = scene.objective;
  const goals = $('#illustrated-optional'); goals.replaceChildren();
  for (const goal of scene.optionalObjectives) goals.append(el('li', '', goal));
  $('#location-picture').replaceChildren(scene.image ? imageNode(scene.image, scene.location, 'location-picture') : el('div', 'location-placeholder', scene.location));
  illustratedItems($('#illustrated-room'), scene.visibleObjects);
  illustratedItems($('#illustrated-inventory'), scene.inventory);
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
        for (const value of values) list.append(el('li', '', value));
        section.append(list);
      } else section.append(el('p', 'scene-empty', label === 'CARRYING' ? 'Nothing' : 'None'));
      target.append(section);
    }
  };
  populate($('#scene-details'), false); populate($('#mobile-scene-details'), true);
}
function renderStory() {
  if (!state.game) return;
  const game = state.game, ended = game.outcome !== 'playing';
  const illustrated = game.theme === 'journal' || game.theme === 'storybook';
  document.body.dataset.illustrationTheme = illustrated ? game.theme : '';
  $('#story-art').hidden = illustrated;
  if (illustrated) { $('#scene-panel').hidden = true; mobileScene.hidden = true; renderIllustrated(game.scene); }
  else { $('#illustrated-scene').hidden = true; renderScene(game.scene); }
  const item = state.stories.find((x) => x.id === game.story);
  $('#story-title').textContent = item?.title || 'Your adventure';
  $('#illustrated-title').textContent = item?.title || 'Your adventure';
  $('#illustrated-title').hidden = !illustrated;
  $('#story-art').dataset.theme = game.story;
  const transcript = $('#transcript'); transcript.replaceChildren();
  const opening = el('div', 'opening'); opening.append(el('p', 'scene-label', '✳  THE STORY BEGINS'), el('p', 'opening-text', game.opening)); transcript.append(opening);
  game.history.forEach((turn, index) => {
    const row = el('article', 'turn'); const num = el('span', 'turn-number', String(index + 1).padStart(2, '0')); const content = el('div', 'turn-content');
    content.append(el('p', 'player-line', '›  ' + turn.text), narration(turn.reply));
    if (illustrated && turn.handout) content.append(imageNode(turn.handout, 'discovered page', 'handout-picture'));
    row.append(num, content); transcript.append(row);
  });
  $('#ending').hidden = !ended;
  $('#ending-label').textContent = game.outcome === 'won' ? 'VICTORY' : 'DEFEAT';
  $('#ending-title').textContent = game.outcome === 'won' ? 'Your journey is complete' : 'Your journey ends here';
  form.hidden = ended; $('#story-controls').hidden = ended; $('#ending-options').hidden = !more; $('#ending-more').setAttribute('aria-expanded', String(more));
  $('#undo').disabled = !game.canUndo; $('#ending-undo').disabled = !game.canUndo;
}
function render() {
  if (!state) return;
  if (renderedRevision !== null && state.revision !== renderedRevision && imageDialog.open) imageDialog.close();
  renderedRevision = state.revision;
  syncModel(); renderCatalog(); renderStory();
  catalog.hidden = inStory && !!state.game; story.hidden = !inStory || !state.game;
  if (story.hidden) document.body.dataset.illustrationTheme = '';
  retryArea.hidden = !pending || busy;
  const waiting = busy && pending?.action === 'move';
  $('#progress').textContent = waiting ? '✦  The Game Master is considering your move…' : 'ENTER TO SEND · UP TO 1,000 CHARACTERS';
  $('#send').textContent = waiting ? '•••' : 'SEND ↗';
  const locked = busy || !!pending;
  for (const node of document.querySelectorAll('button, input')) node.disabled = locked;
  $('#image-close').disabled = false;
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
function showStory() { if (!state?.game || pending || busy) return; sessionStorage.removeItem('thinking-home'); inStory = true; more = false; status.textContent = ''; render(); if (state.game.outcome === 'playing') command.focus(); else $('#ending-title').focus(); }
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
    if (!state.game) inStory = false;
    else if (!sessionStorage.getItem('thinking-home')) inStory = true;
    status.textContent = state.incompatible ? 'The adventure has changed. The previous playtest is on file. Start a new journey to continue.' : message;
    if (pending && pending.revision !== state.revision) keepPending(null);
  } catch { status.textContent = 'Could not connect to the local story service. Refresh to try again.'; $('#catalog-list').replaceChildren(el('p', 'load-error', status.textContent)); }
  finally { busy = false; render(); if (pending) $('#retry').focus(); }
}
async function sendNew(action, extra = {}) {
  if (busy || pending || !state) return;
  const payload = {id:crypto.randomUUID(), revision:state.revision, action, ...extra};
  keepPending(payload); await sendPending();
}
async function sendPending() {
  if (!pending || busy) return;
  busy = true; status.textContent = 'The story is thinking…'; render();
  let completed = false;
  try {
    const response = await fetch('/api/thinking', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(pending)});
    const data = await response.json();
    if (!response.ok || data.error) {
      const error = data.error;
      if (error === 'stale' || error === 'expired') {
        keepPending(null); busy = false; await load({message: error === 'stale' ? 'This journey changed. Showing its latest state.' : 'This session expired. Showing the current journeys.'}); return;
      }
      if (error === 'unverified') {
        keepPending(null); busy = false; await load({message:'Play paused because the model charge could not be verified.'}); return;
      }
      if (['budget','invalid','limit','failed'].includes(error)) {
        keepPending(null); status.textContent = ({failed:'The Game Master couldn’t finish that move. Nothing changed. Edit your move or send it again.',budget:'The local spending limit has been reached.', invalid:'That request could not be accepted.', limit:'This journey has reached its move limit.'})[error];
      } else status.textContent = error === 'busy' ? 'A request is still in progress. Retry the same request shortly.' : 'We couldn’t confirm the result. Retry the same request.';
      return;
    }
    const action = pending.action; keepPending(null); state = data; inStory = !!state.game; more = false; sessionStorage.removeItem('thinking-home');
    status.textContent = action === 'undo' ? 'Last change undone.' : action === 'start' ? 'A new journey begins.' : '';
    if (action === 'move' || action === 'start') command.value = '';
    completed = true;
  } catch { status.textContent = 'Connection interrupted. Retry the same request to check its result.'; }
  finally { busy = false; render(); if (pending) $('#retry').focus(); else if (completed && state?.game) { if (state.game.outcome !== 'playing') $('#ending-title').focus(); else command.focus(); }
    if (pending || status.textContent && !completed) status.scrollIntoView({block:'nearest'});
    if (completed && state.game && inStory && !form.hidden) form.scrollIntoView({block:'nearest'});
  }
}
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
