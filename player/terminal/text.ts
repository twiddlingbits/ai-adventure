import type { TerminalBitmap, TerminalHost } from './terminal.ts'
import { stripVTControlCharacters } from 'node:util'

export const plain = (text: string) => stripVTControlCharacters(text)
  .replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, '')

export const widthOf = (text:string) => Array.from(plain(text)).reduce((n,c) =>
  n+(/\p{Mark}/u.test(c) ? 0 : /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uff01-\uff60]|\p{Emoji_Presentation}/u.test(c) ? 2 : 1),0)

/** Keep authored paragraph breaks. Split only tokens wider than a whole row. */
export function wrap(text:string,columns:number) {
  const width=Math.max(2,columns)
  const rows:string[]=[]
  for (let line of plain(text).split('\n')) {
    while (widthOf(line)>width) {
      let chars=0, n=0
      for (const c of line) {
        if ((n+=widthOf(c))>width) break
        chars+=c.length
      }
      const cut = line.lastIndexOf(' ',chars)
      const end = cut>0 ? cut : chars
      rows.push(line.slice(0,end))
      line = line.slice(end).trimStart()
    }
    rows.push(line)
  }
  return rows
}

/** Retain only styling for trusted title art and rasterized pictures. */
export function styled(text: string) {
  return text.split(/(\x1b\[[0-9;]*m)/)
    .map(part => /^\x1b\[[0-9;]*m$/.test(part) ? part : plain(part)).join('')
}

const maxData = 16 * 1024 * 1024
const validSize = (width: number, height: number) => width > 0 && width <= 2560 && height > 0 && height <= 1440

// Check the PNG envelope before embedding it in a terminal command. The
// terminal decodes the image. No file names or arbitrary control bytes pass.
function png(data: string) {
  if (data.length < 60 || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false
  const header=Buffer.from(data.slice(0,32),'base64')
  return header.subarray(0,16).toString('hex')==='89504e470d0a1a0a0000000d49484452' &&
    validSize(header.readUInt32BE(16),header.readUInt32BE(20)) &&
    Buffer.from(data.slice(-20),'base64').subarray(-12).toString('hex')==='0000000049454e44ae426082'
}

// Validate the raster, bounded repeats and palette of the sixel subset used by
// the host. A printable payload can still contain oversized repeat commands.
function sixel(data: string) {
  const raster=/^"1;1;([1-9]\d{0,3});([1-9]\d{0,3})/.exec(data)
  if (!raster) return false
  const width=Number(raster[1]), height=Number(raster[2])
  if (!validSize(width,height)) return false
  let x=0, y=0, pixels=false
  const command=/(?:#(\d{1,3})(?:;2;(\d{1,3});(\d{1,3});(\d{1,3}))?|!(\d{1,4})[?-~])/y
  for (let i=raster[0].length;i<data.length;i++) {
    const c=data[i]
    if (c==='$') { x=0; continue }
    if (c==='-') { x=0; y+=6; if (y>=height && i+1<data.length) return false; continue }
    if (c>='?' && c<='~') x++
    else {
      command.lastIndex=i
      const match=command.exec(data)
      if (!match) return false
      i=command.lastIndex-1
      if (c==='#') {
        if (+match[1]>255 || +match[2]>100 || +match[3]>100 || +match[4]>100) return false
        continue
      }
      if (!+match[5]) return false
      x+=+match[5]
    }
    if (x>width || y>=height) return false
    pixels=true
  }
  return pixels
}

type Picture = {lines: string[]; bitmap?: {columns:number; rows:number; protocol:TerminalBitmap['protocol']; sequence:string}}

export function pictureRows(picture: TerminalHost['picture'], width: number, height: number, screen=false): Picture {
  const empty: Picture={lines:[]}
  if (!picture || !Number.isSafeInteger(height) || !Number.isSafeInteger(width) || height<1 || width<2) return empty
  const value=picture(width,height)
  if (Array.isArray(value)) {
    if (value.length>height || !value.every(line=>typeof line==='string')) return empty
    const lines=value.map(line=>styled(line)+'\x1b[0m')
    return lines.every(row=>!row.includes('\n') && widthOf(row)<=width) ? {lines} : empty
  }
  if (!value || typeof value!=='object') return empty
  const {columns,rows,protocol,data}=value
  if (!Number.isSafeInteger(columns) || columns<1 || columns>width ||
      !Number.isSafeInteger(rows) || rows<1 || rows>height ||
      typeof data!=='string' || data.length>maxData) return empty
  if (protocol==='sixel' ? !sixel(data) : (protocol!=='kitty' && protocol!=='iterm') || !png(data)) return empty
  const sequence=bitmapSequence({columns,rows,protocol,data},screen ? process.pid : undefined)
  return {lines:Array(rows).fill(''),bitmap:{columns,rows,protocol,sequence}}
}

const end='\x1b\\'

// Called only for validated bitmap payloads. A full-screen player names its
// Kitty image for deletion. Scrolling clients keep earlier images in history.
function bitmapSequence({columns,rows,protocol,data}: TerminalBitmap, id?:number) {
  if (protocol==='sixel') return '\x1bP0;1;0q'+data+end
  if (protocol==='iterm') return '\x1b]1337;File=inline=1;width='+columns+';height='+rows+':'+data+'\x07'
  const header='a=T,f=100,q=2,C=1,c='+columns+',r='+rows+(id ? ',i='+id : '')+','
  let result=''
  for (let i=0;i<data.length;i+=4096) {
    result+='\x1b_G'+(i===0 ? header : '')+'m='+(i+4096<data.length ? '1;' : '0;')+data.slice(i,i+4096)+end
  }
  return result
}

export const eraseKitty='\x1b_Ga=d,d=I,i='+process.pid+',q=2;'+end
