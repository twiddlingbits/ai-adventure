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

export function pictureRows(picture: ((width: number, height: number) => string[]) | undefined,
    width: number, height: number) {
  if (!picture || height < 1 || width < 2) return []
  const rows = picture(width, height).map(line => styled(line) + '\x1b[0m')
  return rows.length <= height && rows.every(row => !row.includes('\n') && widthOf(row) <= width) ? rows : []
}
