import type { readThinkingFolder } from "../adventure/read-folder.mjs"
import type { Speech } from "./performance.mjs"

// Private observation after a committed action, independent of any transport.
export type PlaytestContext = {
  session:string, revision:string, story?:string, storyHash?:string, model?:string
}
export type PlaytestObserver = (event:{phase:string, turn:number}, context:PlaytestContext) => void

/** A single accepted revision authorizes each reference. No disk paths or credentials. */
export type Illustration = {
  ref: string
  caption?: string
  narration?: string
  exitMarkers?: {exitIndex:number, x:number, y:number}[]
  objectTargets?: {visibleIndex:number, x:number, y:number, width:number, height:number}[]
} & ({kind:"image"} | {kind:"video", loopStart?:number, stillAt?:number})

export type ItemView = {name:string, illustration?:Illustration, narration?:string}
export type LocationView = {
  name:string
  description:string
  illustration?:Illustration
  reverseView?:Illustration
}
export type Outcome = "victory" | "defeat"
export type PlayerView =
  | { screen:"title", title:string, illustration?:Illustration }
  | {
      screen:"play" | "end"
      title:string
      turn:number
      location:LocationView
      exits:{label:string}[]
      visibleObjects?:ItemView[]
      inventory:ItemView[]
      objective:string
      optionalObjectives:string[]
      solvedPuzzles:string[]
      outcome?:Outcome
      canUndo:boolean
      ambience?:{key:string, ref:string}
    }

export type ReplyPart =
  | {type:"text", text:string}
  | {type:"illustration", role:"handout"|"detail", illustration:Illustration, text:string}

export type TranscriptEntry = {input?:string, parts:ReplyPart[], narration?:string}
export type Result = {
  status:"ok"|"ended"|"blocked"
  parts:ReplyPart[]
  outcome?:Outcome
  narration?:string
  soundEffect?:string
}
export type InputResult = Result & {createsUndoPoint:boolean}

export type SessionOptions = {
  provider: {
    send(body:string, signal:AbortSignal):Promise<Response>
    assistant?:boolean
    model?:string
  }
  speech?:Speech
  onPlaytest?:PlaytestObserver
}
export type Adventure = ReturnType<typeof readThinkingFolder>
// Private JSON. Only the trusted host may persist and return this value.
declare const privateSave: unique symbol
export type ThinkingSave = { readonly [privateSave]:"thinking" }
export interface GameSession {
  readonly gameId:string
  start():Promise<Result>
  execute(prose:string):Promise<InputResult>
  getPlayerView():PlayerView
  getTranscript():TranscriptEntry[]
  openMedia(ref:string):Promise<{contentType:string,body:ReadableStream<Uint8Array>}>
  undo():Result
  reset():Promise<Result>
  snapshot():ThinkingSave
  restore(save:ThinkingSave):Result
}
