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
  if (cover) {
    const image = el('img','card-art');
    image.alt = '';
    image.loading = import.meta.env?.MODE === 'toolkit' ? 'eager' : 'lazy';
    image.src = cover;
    card.append(image);
  }
  const copy = el('div','card-copy');
  copy.append(el('p','card-kicker','A ' + mode + ' adventure'),el('h3','',item.title));
  if (item.description) {
    const format = item.illustrated ? 'Illustrated' : item.sound ? 'Text' : 'Text only';
    const details = [item.difficulty,item.duration,item.sound ? format + ' & Sound' : format];
    copy.append(el('p','card-estimates',details.filter(Boolean).join(' · ')),
      el('p','card-description',item.description));
  }
  if (resume && item.saved) copy.append(el('p','card-note','Saved at ' + item.saved.location));
  if (item.updated) copy.append(el('p','card-note','This adventure changed. Starting it replaces your previous journey.'));
  if (open) {
    const start = el('button','primary',resume ? 'Resume journey' : 'Begin the story');
    start.type = 'button';
    start.setAttribute('aria-label',(resume ? 'Resume ' : 'Begin ') + item.title + ' · ' + mode);
    start.addEventListener('click',open);
    copy.append(start);
  }
  card.append(copy);
  return card;
}
