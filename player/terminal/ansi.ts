import { emitKeypressEvents, type Key } from 'node:readline'
import type { PanelEntry, TerminalHost, TerminalView } from './terminal.ts'
import { plain, widthOf, wrap, styled, pictureRows } from './text.ts'

const reset = '\x1b[0m'
const accent = '\x1b[1;33m'
const label = '\x1b[36m'
const faint = '\x1b[2m'
const clear = '\x1b[H\x1b[2J'
export function titleScreen(view: TerminalView, width:number, height:number, picture?: TerminalHost['picture']) {
  const art = styled(view.titleArt ?? '')
  const rows = art.split('\n')
  const center=(s:string)=>' '.repeat(Math.max(0,Math.floor((width-widthOf(s))/2)))+s
  const rule=faint+'─'.repeat(Math.max(2,Math.min(width-2,widthOf(view.title)+12)))+reset
  const artWidth = Math.max(...rows.map(widthOf))
  const inset=' '.repeat(Math.max(0,Math.floor((width-artWidth)/2)))
  const title=[center(rule), ...wrap(view.title,width-1).map(t=>center(accent+t+reset)), center(rule)]
  // Letterspaced titles in the picture only need to be shown once.
  const letters=(s:string)=>plain(s).replace(/[^\p{L}\p{N}]/gu,'').toUpperCase()
  const includesTitle=letters(view.title)!=='' && letters(art)===letters(view.title)
  const fits=art && artWidth<width && rows.length+2+(includesTitle ? 0 : title.length+1)<=height
  const lines=[
    ...(fits ? rows.map(r=>inset+r+reset).concat('') : []),
    ...(fits && includesTitle ? [] : [...title,''])]
  lines.push(...pictureRows(picture,width-1,height-lines.length-1).map(center),center('Press Enter to begin.'))
  return clear+'\r\n'.repeat(Math.max(0,Math.floor((height-lines.length)/2)))+lines.join('\r\n')
}

export function scene(view:TerminalView) {
  const list = (choices: {name:string}[] = []) => choices.map(o=>o.name).join(', ')
  return [view.location?.description ?? '','',...(view.visibleObjects?.length ? ['You see     '+list(view.visibleObjects)] : []),
    'Exits       '+(view.exits?.map(e=>e.label).join(', ')||'none known'),'Carrying    '+(list(view.inventory)||'nothing'),
    ...(view.carriedContents?.length ? ['Inside      '+list(view.carriedContents)] : []),
    ...(view.objective ? ['Goal        '+view.objective] : []),
    ...(view.optionalObjectives ?? []).map(goal=>'Optional    '+goal)]
}

export type Editor = {draft:string; cursor:number; offset:number}
type Log = (string | PanelEntry)[]

// An illustration reference can change between requests even when the player
// stays put. Compare only the location identity and the text in the panel.
function sameLocation(saved: NonNullable<TerminalView['location']>, current: TerminalView['location']) {
  return current && saved.id===current.id && saved.name===current.name && saved.description===current.description
}

// Keep complete entries for scrollback and small terminals. Only the latest
// automatic scene and the pending question can already be on the screen.
function transcript(log:Log, view:TerminalView, showScene:boolean) {
  const latestLocation = showScene ? log.findLastIndex(line=>typeof line!=='string' && line.besideScene) : -1
  const question = view.question ? log.findLastIndex(line=>typeof line!=='string' && line.withoutPrompt!==undefined) : -1
  return log.map((line,index) => {
    if (typeof line==='string') return line
    if (view.screen!=='play') return line.text
    const beside = line.besideScene
    const body = index===latestLocation && beside && sameLocation(beside.location,view.location) ? beside : line
    return index===question ? body.withoutPrompt ?? body.text : body.text
  })
}

export function render(view:TerminalView, log:Log, editor:Editor, columns:number, height:number, picture?: TerminalHost['picture'], waiting=false) {
  const inset=columns>=60?'  ':''
  const width=Math.max(4,Math.min(columns-1-inset.length*2,90))
  const count=view.turn===undefined ? '' : 'Turns '+view.turn
  const name=plain(view.location?.name ?? view.title)
  const head=widthOf(name)+count.length+1<=width ?
    accent+name+reset+' '.repeat(width-widthOf(name)-count.length)+faint+count+reset :
    accent+wrap(name,width)[0]+reset
  const question=view.question ? wrap(view.question.prompt,width) : []
  const details=scene(view).flatMap((s,i)=>{
    if (i<2 || width<28) return wrap(s,width)
    const words=wrap(s.slice(12),width-12)
    return words.map((row,n)=>(n ? '            ' : label+s.slice(0,12)+reset)+row)
  })
  const compact = details.length+question.length+7>height
  const image=pictureRows(picture,width,height-details.length-question.length-9)
  const top=compact ? [head,...(width>=23 && height>=9 ? [faint+'F2 for full scene'+reset] : [])] :
    [...(height>=20?['']:[]),head,...image,'',...details,'']
  const divider=faint+'─'.repeat(width)+reset
  const space=Math.max(1,height-top.length-2-question.length)
  const rows=transcript(log,view,!compact).flatMap(s=>wrap(s,width).map(row=>row.startsWith('> ') ? label+row+reset : row))
  editor.offset=Math.max(0,Math.min(editor.offset,rows.length-space))
  const end=rows.length-editor.offset
  const visible=rows.slice(Math.max(0,end-space),end)
  const pad=visible.at(-1)==='' ? [] : Array(Math.min(1,Math.max(0,space-visible.length))).fill('')
  const chars=Array.from(editor.draft)
  let start=0
  let left=widthOf(chars.slice(0,editor.cursor).join(''))
  while (left>width-3) left-=widthOf(chars[start++])
  const column=3+inset.length+widthOf(chars.slice(start,editor.cursor).join(''))
  let endOfDraft=editor.cursor
  while (endOfDraft<chars.length && widthOf(chars.slice(start,endOfDraft+1).join(''))<=width-2) endOfDraft++
  const prompt=waiting ? accent+'Working…'+reset : accent+'> '+reset+chars.slice(start,endOfDraft).join('')
  const screen=[...top,divider,...visible,...pad,...question,prompt].slice(-height)
  return clear+screen.map(row=>inset+row).join('\r\n')+'\x1b['+screen.length+';'+column+'H'
}

export function playAnsi(game:TerminalHost):Promise<void> {
  let finish!: ()=>void, fail!: (reason:unknown)=>void
  const finished=new Promise<void>((resolve,reject)=>{finish=resolve;fail=reject})
  let waiting=false
  const input=process.stdin, output=process.stdout
  const log:Log=[], history:string[]=[]
  const editor:Editor={draft:'',cursor:0,offset:0}
  let index=0, saved='', started=false, closed=false
  const raw=input.isRaw
  let view:TerminalView
  const draw=()=> {
    if (closed) return
    try {
      const {columns, rows}=output
      if (!waiting) view=game.view()
      if (started) output.write(render(view, log, editor, columns, rows, game.picture, waiting))
      else if (waiting) output.write(clear+accent+'Working…'+reset)
      else output.write(titleScreen(view, columns, rows, game.picture))
    } catch (error) { stop(error) }
  }
  function set(text:string) {
    editor.draft=text
    editor.cursor=Array.from(text).length
  }
  const close=()=>stop()
  function stop(error?:unknown) {
    if (closed) return
    closed=true
    input.off('keypress',key)
    output.off('resize',draw)
    input.off('end',close)
    process.off('SIGTERM',close)
    process.off('SIGINT',close)
    try {
      input.setRawMode(raw)
      input.pause()
      output.write(reset+'\x1b[?1049l')
    } catch (failure) { error ??= failure }
    try { game.close?.() } catch (failure) { error ??= failure }
    if (error!==undefined) fail(error)
    else finish()
  }
  async function key(text:string,k:Key) {
    try {
      if (k.ctrl && (k.name==='c'||k.name==='d')) return close()
      if (closed || waiting) return
      let present=false
      if (!started) {
        if (k.name!=='return' && k.name!=='enter') return
        // Keep synchronous actions synchronous, including pasted commands.
        const pending=game.start()
        let opening:PanelEntry
        if (pending instanceof Promise) {
          waiting=true
          draw()
          opening=await pending
          if (closed) return
          waiting=false
        } else opening=pending
        present=true
        if (opening.text) log.push('',opening,'')
        started=true
      } else if (k.name==='pageup' || k.name==='pagedown') {
        editor.offset+=(k.name==='pageup'?1:-1)*Math.max(1,Math.floor(output.rows/4))
      } else if (k.name==='f2') {
        log.push(...scene(game.view()))
        editor.offset=0
      } else if (k.name==='up' || k.name==='down') {
        if (index===history.length) saved=editor.draft
        index=Math.min(history.length,Math.max(0,index+(k.name==='up'?-1:1)))
        set(history[index]??saved)
      } else if (k.name==='return'||k.name==='enter') {
        const line=editor.draft
        if (line.trim()) {
          history.push(line)
          index=history.length
        }
        set('')
        editor.offset=0
        const pending=game.input(line)
        let reply:PanelEntry|null
        if (pending instanceof Promise) {
          waiting=true
          draw()
          reply=await pending
          if (closed) return
          waiting=false
        } else reply=pending
        if (reply===null) return close()
        if (line.trim()) {
          present=true
          log.push('> '+line,reply,'')
          if (log.length>500) log.splice(0,log.length-500)
        }
      } else {
        const chars=Array.from(editor.draft)
        switch (k.name) {
          case 'left': editor.cursor=Math.max(0,editor.cursor-1); break
          case 'right': editor.cursor=Math.min(chars.length,editor.cursor+1); break
          case 'home': editor.cursor=0; break
          case 'end': editor.cursor=chars.length; break
          case 'backspace': if (editor.cursor) chars.splice(--editor.cursor,1); break
          case 'delete': chars.splice(editor.cursor,1); break
          default:
            if (!k.ctrl && !k.meta && text && plain(text)===text && !text.includes('\n') && chars.length<1000) {
              chars.splice(editor.cursor,0,...text)
              editor.cursor+=Array.from(text).length
            }
        }
        editor.draft=chars.join('')
      }
      draw()
      if (present && !closed) game.onPresented?.('ansi')
    } catch (err) {
      if (closed) return
      waiting=false
      if (!started) return stop(err)
      log.push(plain(String(err)))
      draw()
    }
  }
  emitKeypressEvents(input)
  input.setRawMode(true)
  output.write('\x1b[?1049h')
  input.on('keypress',key)
  input.on('end',close)
  output.on('resize',draw)
  process.on('SIGTERM',close)
  process.on('SIGINT',close)
  draw()
  return finished
}
