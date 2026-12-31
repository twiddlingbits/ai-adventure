// The trusted host owns the session. Its UI receives only public views and replies.
export { aboutEngine, createSession } from "../game-server/thinking/session-api.mjs";
export type * from "../game-server/thinking/host-interface.ts";
// Lower-level operations for callers providing their own Game Master.
export { start, submit, undo, validScene, validEnvelope } from "../engine/thinking/session.mjs";
export type {
  SceneImage, SceneObject, SceneText, Scene, Snapshot, Turn, Session, Outcome as NotebookOutcome
} from "../engine/thinking/session.mjs";
