export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// Only victory retires the resume action. Defeat and quitting can still be undone.
export function journeyAction(item, game = undefined) {
  if (item.saved) return item.saved.won ? 'replay' : 'resume';
  if (game?.story === item.id) return game.outcome === 'won' ? 'replay' : 'resume';
  return 'begin';
}

// A shared link identifies a catalog entry, never a particular run.
export function storyAddress(engine, id) {
  return '/' + engine + '.html?story=' + encodeURIComponent(id);
}

// A fresh visit to a linked site's picker always starts in the catalog.
// A refresh of game data during play can keep the journey already on screen.
export function resumeFromPicker({game, storyLinks, inStory, homeSelected}) {
  return !!game && (storyLinks ? inStory : !homeSelected);
}

export function thinkingLink(search, state, pending) {
  const ids = new URLSearchParams(search).getAll('story');
  // The tab may already be awaiting a result. Only the original request can
  // safely be retried and its button must stay with the original adventure.
  const target = pending ? (pending.action === 'start' ? pending.story : state.game?.story)
    : ids.length === 1 ? ids[0] : null;
  const item = state.stories.find(story => story.id === target);
  if (!item) return null;
  // Starting Thinking calls a live GM. Opening a link alone must never start
  // a journey, including a replay after victory or replacing another save.
  return {item, resume: pending ? pending.action !== 'start' : journeyAction(item, state.game) === 'resume'};
}

// A shared-menu replay is valid only for the exact victory the player saw.
export function classicReplayToken(item) {
  const save = item.saved;
  return save?.won ? JSON.stringify([item.id,save.runId,save.revision]) : null;
}

// If one service is offline, show only its public listings, without controls.
export async function publicCards(engine, list) {
  if (list.childElementCount) return; // Keep the static cards already in the page.
  const response = await fetch('/catalog.json', {signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('Catalog unavailable');
  const cards = (await response.json())[engine];
  if (list.childElementCount) return; // A retry may already have restored the controls.
  const title = engine === 'classic' ? 'Classic' : 'Thinking';
  list.replaceChildren(...cards.map(item => storyCard(item, title, false, null)));
}

export function storyCard(item,mode,resume,open) {
  const card = el('article','story-card');
  card.dataset.theme = item.id;
  const cover = item.cover ? '/covers/' + encodeURIComponent(item.cover)
    : import.meta.env?.MODE === 'toolkit' ? null : new URL('../shared/lantern.svg', import.meta.url).href;
  const primaryId = 'journey-' + mode.toLowerCase() + '-' + item.id;
  if (cover) {
    const image = el('img','card-art');
    image.alt = '';
    image.loading = import.meta.env?.MODE === 'toolkit' ? 'eager' : 'lazy';
    image.src = cover;
    // A native label activates the same button and respects its disabled or
    // replaced state without adding a duplicate action to the tab order.
    if (open) {
      const label = el('label','card-cover');
      label.htmlFor = primaryId;
      label.append(image);
      card.append(label);
    } else card.append(image);
  }
  const copy = el('div','card-copy');
  copy.append(el('p','card-kicker','A ' + mode + ' adventure'),el('h3','',item.title));
  if (item.description) {
    const media = [item.illustrated && 'Illustrations',item.video && 'Video',item.sound && 'Audio'].filter(Boolean);
    const details = [item.difficulty,item.duration,...(media.length ? media : ['Text only'])];
    copy.append(el('p','card-estimates',details.filter(Boolean).join(' · ')),
      el('p','card-description',item.description));
  }
  if (resume && item.saved) copy.append(el('p','card-note','Saved at ' + item.saved.location));
  if (item.updated) copy.append(el('p','card-note','This adventure changed. Starting it replaces your previous journey.'));
  if (open) {
    const start = el('button','primary',resume ? 'Resume journey' : 'Begin the story');
    start.id = primaryId;
    start.type = 'button';
    start.setAttribute('aria-label',(resume ? 'Resume ' : 'Begin ') + item.title + ' · ' + mode);
    start.addEventListener('click',open);
    copy.append(start);
  }
  card.append(copy);
  return card;
}
