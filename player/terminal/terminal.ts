// Shared by both terminal displays. A host translates input and provides
// public data. Neither renderer needs the game, its parser or its private save.
type Item = { name: string }
type Location = { id?: string; name: string; description: string }
export type TerminalView = {
  screen: 'title' | 'play' | 'end'
  title: string
  titleArt?: string
  turn?: number
  location?: Location
  exits?: {label: string}[]
  visibleObjects?: Item[]
  inventory?: Item[]
  carriedContents?: Item[]
  objective?: string
  optionalObjectives?: string[]
  score?: number
  question?: {prompt: string}
}

type Body = { text: string; withoutPrompt?: string }
export type PanelEntry = Body & {
  besideScene?: Body & { location: Location }
}

type Awaitable<T> = T | Promise<T>
export type TerminalMode = 'plain' | 'ansi'

export interface TerminalHost {
  title: string
  view(): TerminalView
  start(): Awaitable<PanelEntry>
  input(line: string): Awaitable<PanelEntry | null>
  /** Return cached rows, with optional SGR colors. Resizing can redraw them. */
  picture?(width: number, height: number): string[]
  /** Start optional media only after a reply. No replay on resize or scrolling. */
  onPresented?(mode: TerminalMode): void
  close?(): void
}

export function supportsAnsi() {
  return !!process.stdin.isTTY && !!process.stdout.isTTY &&
    (process.env.TERM !== 'dumb' || process.platform === 'win32' || !!process.env.WT_SESSION)
}
