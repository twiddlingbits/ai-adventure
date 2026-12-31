import { createInterface } from 'node:readline'
import type { PanelEntry, TerminalHost } from './terminal.ts'
import { pictureRows, plain, widthOf, wrap } from './text.ts'

export async function playPlain(game: TerminalHost) {
  const lines = createInterface({input:process.stdin, terminal:false, crlfDelay:Infinity})
  // Start buffering a pipe before the opening calls an asynchronous Game Master.
  const commands = lines[Symbol.asyncIterator]()
  const terminal = process.stdout.isTTY
  let closed = false
  let interrupt: (()=>void) | undefined
  function close() {
    if (closed) return
    closed = true
    interrupt?.()
    lines.close()
    process.stdin.pause()
    process.off('SIGTERM',close)
    process.off('SIGINT',close)
    game.close?.()
  }
  function print(text:string) {
    const width=Math.min(88,process.stdout.columns-1)
    process.stdout.write((terminal ? wrap(text,width).join('\n')+'\n' : plain(text))+'\n')
  }
  async function present(result: PanelEntry | null | Promise<PanelEntry | null>) {
    let reply: PanelEntry | null
    if (result instanceof Promise) {
      if (terminal) process.stdout.write('Working… ')
      try {
        reply=await Promise.race([result,new Promise<null>(resolve=>{interrupt=()=>resolve(null)})])
      } finally {
        interrupt=undefined
        if (terminal) process.stdout.write('\n')
      }
    } else reply=result
    if (closed || reply===null) return false
    if (terminal) {
      const picture=pictureRows(game.picture,process.stdout.columns-1,Math.min(12,Math.floor(process.stdout.rows/2)))
      if (picture.bitmap) {
        // Scroll first, then draw in the reserved rows and restore the text cursor.
        const {columns,rows,sequence}=picture.bitmap
        const column=1+Math.floor((process.stdout.columns-columns)/2)
        process.stdout.write('\r\n'.repeat(rows)+'\x1b7\x1b['+rows+'A\x1b['+column+'G'+sequence+'\x1b8')
      } else if (picture.lines.length) process.stdout.write(picture.lines.join('\n')+'\n')
    }
    if (reply.text) print(reply.text)
    game.onPresented?.('plain')
    return true
  }
  process.on('SIGTERM',close)
  process.on('SIGINT',close)
  try {
    if (terminal) print(game.title+'\n'+'─'.repeat(Math.min(88,widthOf(game.title))))
    else print(game.title)
    if (!await present(game.start())) return
    process.stdout.write('> ')
    for await (const line of commands) {
      if (closed) break
      if (!line.trim()) {
        process.stdout.write('> ')
        continue
      }
      try {
        if (!await present(game.input(line))) break
      } catch (error) {
        console.error(plain(String(error)))
        process.exitCode = 1
      }
      process.stdout.write('> ')
    }
    process.stdout.write('\n')
  } finally { close() }
}
