export { engine } from "../session/uai.ts";
export { configuredGame } from "../session/configured.mjs";
// The trusted host owns the session. Its UI receives only public views and replies.
export { aboutEngine, createSession } from "../session/create-session.mjs";
export type * from "../session/types.ts";
// Lower-level operations for callers providing their own Game Master.
export { start, submit, undo, validScene, validEnvelope } from "../engine/turns.mjs";
export type {
  SceneImage, SceneObject, SceneText, Scene, Snapshot, Turn, Session, Outcome as NotebookOutcome
} from "../engine/turns.mjs";
