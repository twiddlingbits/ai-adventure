// Three scripted illustrations of a turn. Nothing here connects to a game or save.
const $ = selector => document.querySelector(selector)
const layouts = [...document.querySelectorAll('[data-layout]')]
const log = $('#log')
const reading = $('.reading')
const viewer = $('#viewer')
const moves = {
  book: {
    name: 'Almanac',
    reply: 'There’s a page turned down at the corner. Tam’s written in the margin beside a drawing of his straw hive. I’d know that hand anywhere.',
    shortcuts: ['read', 'read almanac', 'almanac', 'read book']
  },
  key: {
    name: 'Iron door key',
    reply: 'You lift the iron key off its nail and slip it into your pocket. I never knew Tam to lock that door. Mind you, I never knocked.',
    shortcuts: ['key', 'get key', 'get the key', 'take key', 'take the iron key']
  },
  smoker: {
    name: 'Bee smoker',
    reply: 'You put the spout to the embers and give the bellows a squeeze. A curl of white smoke rises. You take the smoker by the handle.',
    shortcuts: ['smoker', 'light and take smoker']
  }
}
const entry = 'When I die, knock three times with the door key and tell the bees plain that I’m gone. Tell them at the straw hive. They were born in it and will hear news nowhere else.'
const turns = []
const actionButton = id => $('[data-action="' + id + '"]')
for (const [id, move] of Object.entries(moves)) {
  move.command = actionButton(id).textContent
  actionButton(id).onclick = () => play(id)
}

function setView() {
  const active = layouts.find(b => '#' + b.dataset.layout === location.hash) || layouts[0]
  document.body.dataset.view = active.dataset.layout
  for (const b of layouts) b.setAttribute('aria-pressed', b === active)
  if (turns.length) reading.scrollTop = reading.scrollHeight
}
for (const b of layouts) b.onclick = () => { location.hash = b.dataset.layout }
window.addEventListener('hashchange', setView)

function setZoom(zoomed) {
  $('.visual').classList.toggle('zoomed', zoomed)
  $('.visual').scrollTo(0, 0)
  $('#zoom-button').setAttribute('aria-pressed', zoomed)
  $('#zoom-button').textContent = zoomed ? 'Fit to window' : 'Zoom in'
}
function inspect(page, object = null, label = '') {
  const detail = $('#object-detail')
  detail.hidden = !object
  detail.className = 'item-image ' + (object || '')
  detail.setAttribute('aria-label', label)
  $('#large').hidden = !!object
  const picture = $('#large')
  const kitchen = $('#painting img')
  $('#viewer-title').textContent = label || (page ? 'Tam’s almanac' : 'Tam’s kitchen')
  picture.alt = page ? 'Tam’s handwritten entry beside a sketch of the straw hive. A transcription follows.' : kitchen.alt
  if (!object) picture.src = page ? 'almanac.png' : kitchen.src
  $('#transcription').hidden = !page
  $('#transcription').open = false
  $('#transcription p').textContent = page ? entry : ''
  setZoom(false)
  viewer.showModal()
  $('#close').focus()
}
$('#painting').onclick = () => inspect(false)
$('#zoom-button').onclick = () => setZoom(!$('.visual').classList.contains('zoomed'))
$('#close').onclick = () => viewer.close()
viewer.onclick = event => {
  if (event.target !== viewer) return
  const box = viewer.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) viewer.close()
}
viewer.onclose = () => {
  $('#large').removeAttribute('src')
  $('#large').alt = ''
  $('#transcription p').textContent = ''
}

function item(id, carried) {
  const label = id === 'smoker' ? (carried ? 'Lit smoker' : 'Cold smoker') : moves[id].name
  const button = document.createElement('button')
  const icon = document.createElement('span')
  icon.className = 'item-image ' + (carried && id === 'smoker' ? 'lit' : id)
  icon.setAttribute('aria-hidden', 'true')
  button.append(icon, label)
  button.title = 'Enlarge ' + label
  button.setAttribute('aria-label', button.title)
  button.setAttribute('aria-haspopup', 'dialog')
  button.onclick = () => inspect(false, icon.classList[1], label)
  return button
}

function addTurn(id) {
  const turn = document.createElement('section')
  turn.className = 'turn'
  turn.id = 'turn-' + id
  turn.tabIndex = -1
  const order = document.createElement('div')
  order.className = 'order'
  order.textContent = '› ' + moves[id].command
  const p = document.createElement('p')
  p.textContent = moves[id].reply
  turn.append(order, p)
  if (id === 'book') {
    const handout = document.createElement('button')
    handout.className = 'handout'
    handout.setAttribute('aria-haspopup', 'dialog')
    handout.innerHTML = '<img src="almanac.png" alt="Tam’s handwritten almanac page"><span>Enlarge Tam’s entry ↗</span>'
    handout.onclick = () => inspect(true)
    turn.append(handout)
  }
  log.append(turn)
}

function render() {
  $('#status').textContent = ''
  $('#command').value = ''
  $('#undo').disabled = !turns.length
  const room = $('#room')
  const bag = $('#carried')
  room.replaceChildren()
  bag.replaceChildren()
  log.replaceChildren()
  actionButton('book').textContent = turns.includes('book') ? 'View the page' : moves.book.command
  for (const id of Object.keys(moves)) {
    const carried = id !== 'book' && turns.includes(id)
    actionButton(id).disabled = carried
    if (!carried) room.append(item(id, false))
  }
  for (const id of turns) {
    if (id !== 'book') bag.append(item(id, true))
    addTurn(id)
  }
  if (!bag.children.length) bag.innerHTML = '<span class="empty">Nothing yet</span>'
  reading.scrollTop = turns.length ? reading.scrollHeight : 0
}
function play(id) {
  if (turns.includes(id)) {
    $('#command').value = ''
    $('#status').textContent = ''
    if (id === 'book') inspect(true)
    else $('#status').textContent = 'You’re already carrying it.'
    return
  }
  turns.push(id)
  render()
  const last = log.lastElementChild
  last.focus({preventScroll: true})
  last.scrollIntoView({block: 'nearest'})
  if (id === 'book') inspect(true)
}
$('#undo').onclick = () => {
  turns.pop()
  render()
  if (!turns.length) $('#reset').focus()
}
$('#reset').onclick = () => {
  turns.length = 0
  render()
}
$('#move').onsubmit = event => {
  event.preventDefault()
  const input = $('#command').value.trim().toLowerCase().replace(/[.!]$/, '')
  const id = Object.keys(moves).find(k =>
    [actionButton(k).textContent.toLowerCase(), moves[k].command.toLowerCase(), ...moves[k].shortcuts].includes(input))
  if (id) play(id)
  else $('#status').textContent = 'This preview plays the three sample moves above. Choose one to try it.'
}

render()
setView()
