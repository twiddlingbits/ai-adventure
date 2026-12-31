import { emitKeypressEvents, type Key } from 'node:readline'
import type { PanelEntry, TerminalHost, TerminalView } from './terminal.ts'
import { plain, widthOf, wrap, styled, pictureRows, eraseKitty } from './text.ts'

const reset = '\x1b[0m'
const accent = '\x1b[1;33m'
const label = '\x1b[36m'
const faint = '\x1b[2m'
const clear = '\x1b[H\x1b[2J'

function center(text:string, columns:number) {
  return ' '.repeat(Math.max(0,Math.floor((columns-widthOf(text))/2)))+text
}

function openingStatus(message:string|undefined,columns:number,rows:number) {
  const width=Math.max(1,columns-1)
  const label=plain(message ?? 'Working…').replaceAll('\n',' ')
  const lines=wrap(label,width).slice(0,Math.max(1,rows))
  const top=Math.max(0,Math.floor((rows-lines.length)/2))
  return clear+'\r\n'.repeat(top)+lines.map(line=>center(accent+line+reset,columns)).join('\r\n')
}

type Screen = {text: string; protocol?: 'kitty' | 'iterm' | 'sixel'}

function titlePage(view: TerminalView, width:number, height:number, picture?: TerminalHost['picture'], titleCredit?:string): Screen {
  const available=Math.max(1,width-1)
  const prompt=['Press Enter to begin.','Press Enter','Enter'].find(s=>s.length<=available) ?? '↵'
  if (height<=1) return {text:clear+center(prompt,width)}
  const art = styled(view.titleArt ?? '')
  const rows = art.split('\n')
  const rule=faint+'─'.repeat(Math.max(1,Math.min(width-2,widthOf(view.title)+12)))+reset
  const artWidth = Math.max(...rows.map(widthOf))
  const inset=' '.repeat(Math.max(0,Math.floor((width-artWidth)/2)))
  const names=wrap(view.title,available).map(t=>center(accent+t+reset,width))
  const gap=height>=3 ? [''] : []
  const title=names.length+2+gap.length+1<=height ? [center(rule,width),...names,center(rule,width)] : names
  const credit=plain(titleCredit ?? '').trim()
  const showCredit=credit && !credit.includes('\n') && widthOf(credit)<=available && title.length+4<=height
  const footer=[...(showCredit ? ['',center(credit,width)] : []),...gap,center(prompt,width)]
  const space=height-footer.length
  // Letterspaced titles in the picture only need to be shown once.
  const letters=(s:string)=>plain(s).replace(/[^\p{L}\p{N}]/gu,'').toUpperCase()
  const includesTitle=letters(view.title)!=='' && letters(art)===letters(view.title)
  const fits=art && artWidth<=available && rows.length+(includesTitle ? 0 : title.length+1)<=space
  const lines=[
    ...(fits ? rows.map(r=>inset+r+reset) : []),
    ...(fits && !includesTitle ? [''] : []),
    ...(fits && includesTitle ? [] : title.slice(0,space))]
  const image=pictureRows(picture,available,space-lines.length-1,true)
  const first=lines.length+2
  if (image.lines.length) lines.push('',...image.lines.map(s=>image.bitmap ? '' : center(s,width)))
  lines.push(...footer)
  const padding=Math.floor((height-lines.length)/2)
  let text=clear+'\r\n'.repeat(padding)+lines.join('\r\n')
  if (image.bitmap) {
    const column=1+Math.floor((width-image.bitmap.columns)/2)
    text+=cursorAt(padding+first,column)+image.bitmap.sequence+cursorAt(padding+lines.length,widthOf(footer.at(-1)!)+1)
  }
  return {text,protocol:image.bitmap?.protocol}
}

export function titleScreen(...args:Parameters<typeof titlePage>) {
  return titlePage(...args).text
}

// Wrap at the boundaries supplied by the game. An object name can itself
// contain commas, spaces or wide characters.
function listRows(names:string[], width:number, prefix='') {
  const lines:string[]=[]
  let line=prefix
  names.forEach((name,i)=>{
    const item=plain(name)
    const token=i+1<names.length && widthOf(item)!==width ? item+',' : item
    const next=line+(line && line!==prefix ? ' ' : '')+token
    if (!next.includes('\n') && widthOf(next)<=width) {
      line=next
      return
    }
    if (line) lines.push(line.trimEnd())
    const rows=wrap(token,width)
    line=rows.pop()!
    lines.push(...rows)
  })
  return [...lines,line]
}

function sceneRows(view:TerminalView,width?:number) {
  const description=view.location?.description ?? ''
  const lines=width ? [...wrap(description,width),''] : [description,'']
  const names=(objects:{name:string}[])=>objects.map(o=>o.name)
  function field(title:string, value:string | string[]) {
    const prefix=title.padEnd(12)
    if (!width) return [prefix+(typeof value==='string' ? value : value.join(', '))]
    if (width<28) {
      if (typeof value==='string') return wrap(prefix+value,width)
      if (width<=12) return [...wrap(title,width),...listRows(value,width)]
      return listRows(value,width,prefix)
    }
    const rows=typeof value==='string' ? wrap(value,width-12) : listRows(value,width-12)
    return rows.map((row,n)=>(n ? '            ' : label+prefix+reset)+row)
  }
  if (view.visibleObjects?.length) lines.push(...field('You see',names(view.visibleObjects)))
  lines.push(...field('Exits',view.exits?.length ? view.exits.map(e=>e.label) : 'none known'))
  lines.push(...field('Carrying',view.inventory?.length ? names(view.inventory) : 'nothing'))
  if (view.carriedContents?.length) lines.push(...field('Inside',names(view.carriedContents)))
  if (view.objective) lines.push(...field('Goal',view.objective))
  for (const goal of view.optionalObjectives ?? []) lines.push(...field('Optional',goal))
  return lines
}

export function scene(view:TerminalView) {
  return sceneRows(view)
}

export type Editor = {draft:string; cursor:number; offset:number}
type Log = (string | PanelEntry)[]

// Choose by layout. Moving or changing the room never rewrites earlier replies.
function transcript(log:Log, view:TerminalView, showScene:boolean) {
  const question = view.question ? log.findLastIndex(line=>typeof line!=='string' && line.withoutPrompt!==undefined) : -1
  return log.map((line,index) => {
    if (typeof line==='string') return line
    const body = showScene ? line.besideScene ?? line : line
    return index===question ? body.withoutPrompt ?? body.text : body.text
  })
}

function dimensions(columns:number) {
  const inset=columns>=60?'  ':''
  return { inset, width:Math.max(4,Math.min(columns-1-inset.length*2,90)) }
}

function commandLine(editor:Editor, columns:number, waiting:boolean) {
  const {inset,width}=dimensions(columns)
  if (waiting) {
    const text=inset+accent+'Working…'.slice(0,Math.max(1,columns-1-inset.length))+reset
    return {text,column:widthOf(text)+1}
  }
  const chars=Array.from(editor.draft)
  let start=0
  let left=widthOf(chars.slice(0,editor.cursor).join(''))
  while (left>width-3) left-=widthOf(chars[start++])
  const column=3+inset.length+left
  let endOfDraft=editor.cursor
  while (endOfDraft<chars.length && widthOf(chars.slice(start,endOfDraft+1).join(''))<=width-2) endOfDraft++
  return {text:inset+accent+'> '+reset+chars.slice(start,endOfDraft).join(''),column}
}

const cursorAt=(row:number,column:number)=>'\x1b['+row+';'+column+'H'

function frame(view:TerminalView, log:Log, editor:Editor, columns:number, height:number, picture?: TerminalHost['picture'], waiting=false) {
  const {inset,width}=dimensions(columns)
  const count=view.turn===undefined ? '' : 'Turns '+view.turn
  const name=plain(view.location?.name ?? view.title)
  const head=widthOf(name)+count.length+1<=width ?
    accent+name+reset+' '.repeat(width-widthOf(name)-count.length)+faint+count+reset :
    accent+wrap(name,width)[0]+reset
  const question=view.question ? wrap(view.question.prompt,width) : []
  const details=sceneRows(view,width)
  const compact = details.length+question.length+7>height
  const area=height-details.length-question.length-9
  const gapFits=height>=20 && area>=2
  const image=pictureRows(picture,width,gapFits ? area-1 : area,true)
  const gap=image.lines.length && gapFits ? [''] : []
  const imageRow=(height>=20 ? 3 : 2)+gap.length
  const imageWidth=image.bitmap?.columns ?? Math.max(0,...image.lines.map(widthOf))
  const margin=' '.repeat(Math.floor((width-imageWidth)/2))
  const imageLines=image.bitmap ? image.lines : image.lines.map(line=>margin+line)
  const top=compact ? [head,...(width>=23 && height>=9 ? [faint+'F2 for full scene'+reset] : [])] :
    [...(height>=20?['']:[]),head,...gap,...imageLines,'',...details,'']
  const divider=faint+'─'.repeat(width)+reset
  const space=Math.max(1,height-top.length-2-question.length)
  const rows=transcript(log,view,!compact && !!view.location).flatMap(s=>wrap(s,width).map(row=>row.startsWith('> ') ? label+row+reset : row))
  editor.offset=Math.max(0,Math.min(editor.offset,rows.length-space))
  const end=rows.length-editor.offset
  const visible=rows.slice(Math.max(0,end-space),end)
  const pad=visible.at(-1)==='' ? [] : Array(Math.min(1,Math.max(0,space-visible.length))).fill('')

  const prompt=commandLine(editor,columns,waiting)
  const screen=[...top,divider,...visible,...pad,...question].map(row=>inset+row)
  screen.push(prompt.text)
  const row=Math.min(height,screen.length)
  // Paint after the empty rows and surrounding text. Never write spaces over pixels.
  let text=clear+screen.slice(-row).join('\r\n')
  if (image.bitmap) text+=cursorAt(imageRow,inset.length+margin.length+1)+image.bitmap.sequence
  return {row,text:text+cursorAt(row,prompt.column),protocol:image.bitmap?.protocol}
}

export function render(...args:Parameters<typeof frame>) {
  return frame(...args).text
}

export function playAnsi(game:TerminalHost):Promise<void> {
  let finish!: ()=>void, fail!: (reason:unknown)=>void
  const finished=new Promise<void>((resolve,reject)=>{finish=resolve;fail=reject})
  let waiting: 'opening' | 'turn' | false=false
  const input=process.stdin, output=process.stdout
  const log:Log=[], history:string[]=[]
  const editor:Editor={draft:'',cursor:0,offset:0}
  let index=0, saved='', started=false, closed=false
  const raw=input.isRaw
  let view:TerminalView
  let previous:Screen['protocol']
  function paint(next:Screen) {
    const erase=previous==='kitty' ? eraseKitty : ''
    previous=next.protocol
    output.write(erase+next.text)
  }

  let prompt: {columns:number;rows:number;row:number} | undefined
  const draw=()=> {
    if (closed) return
    try {
      const {columns, rows}=output
      if (!waiting) view=game.view()
      if (waiting==='opening') {
        paint({text:openingStatus(game.openingMessage,columns,rows)})
      } else if (started) {
        const next=frame(view,log,editor,columns,rows,game.picture,waiting==='turn')
        prompt={columns,rows,row:next.row}
        paint(next)
      } else paint(titlePage(view,columns,rows,game.picture,game.titleCredit))
    } catch (error) { stop(error) }
  }
  // Only the command row changes during editing. A resize invalidates its position.
  function drawPrompt() {
    if (!prompt || output.rows!==prompt.rows || output.columns!==prompt.columns) return draw()
    const {row,columns}=prompt
    const line=commandLine(editor,columns,waiting==='turn')
    output.write(cursorAt(row,1)+'\x1b[2K'+line.text+cursorAt(row,line.column))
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
      if (previous) output.write((previous==='kitty' ? eraseKitty : '')+clear)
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
          waiting='opening'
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
        log.push(...sceneRows(game.view(),dimensions(output.columns).width).map(plain))
        editor.offset=0
      } else if (k.name==='up' || k.name==='down') {
        if (index===history.length) saved=editor.draft
        index=Math.min(history.length,Math.max(0,index+(k.name==='up'?-1:1)))
        set(history[index]??saved)
        return drawPrompt()
      } else if (k.name==='return'||k.name==='enter') {
        const line=editor.draft
        if (line.trim()) {
          history.push(line)
          index=history.length
        }
        set('')
        editor.offset=0
        let reopening=false
        const pending=game.input(line,()=>{reopening=true})
        let reply:PanelEntry|null
        if (pending instanceof Promise) {
          waiting=reopening ? 'opening' : 'turn'
          if (reopening) draw()
          else drawPrompt()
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
        return drawPrompt()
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
  input.resume()
  draw()
  return finished
}
