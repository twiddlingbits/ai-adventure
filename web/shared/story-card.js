export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function storyCard(item,mode,resume,open) {
  const card = el('article','story-card');
  card.dataset.theme = item.id;
  const image = el('img','card-art');
  image.alt = '';
  image.loading = 'lazy';
  image.src = item.cover ? '/covers/' + encodeURIComponent(item.cover) : '/take-a-lantern.svg';
  const copy = el('div','card-copy');
  copy.append(el('p','card-kicker','A ' + mode + ' adventure'),el('h3','',item.title));
  const details = [item.difficulty,item.duration,item.illustrated ? 'Illustrated' : 'Text only'];
  copy.append(el('p','card-estimates',details.filter(Boolean).join(' · ')),
    el('p','card-description',item.description));
  if (item.saved) copy.append(el('p','card-note','Saved at ' + item.saved.location));
  if (item.updated) copy.append(el('p','card-note','This adventure changed. Starting it replaces your previous journey.'));
  if (open) {
    const start = el('button','primary',resume ? 'Resume journey' : 'Begin the story');
    start.type = 'button';
    start.setAttribute('aria-label',(resume ? 'Resume ' : 'Begin ') + item.title + ' · ' + mode);
    start.addEventListener('click',open);
    copy.append(start);
  }
  card.append(image,copy);
  return card;
}
