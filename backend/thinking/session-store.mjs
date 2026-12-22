import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { pictureExitMarkers, pictureObjectTargets, pictureText, reverseView } from "./illustrations.mjs";
import { fresh, submit, undo } from "../../engine/thinking/session.mjs";

const digest = text => createHash("sha256").update(text).digest("hex");
const uuid = s => typeof s === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
function valid(p, models) {
  if (!p || !uuid(p.id) || !uuid(p.revision)) return false;
  const n = Object.keys(p).length;
  return (p.action === "undo" && n === 3)
    || (p.action === "start" && typeof p.story === "string" &&
      n === 4 + Number(p.playerName !== undefined) &&
      (p.playerName === undefined || (typeof p.playerName === "string" &&
        p.playerName.length <= 32 && p.playerName.isWellFormed() && !/[\x00-\x1f\x7f]/.test(p.playerName))))
    || (p.action === "move" &&
      n === 4 + Number(p.model !== undefined) + Number(p.fast !== undefined) &&
      (p.model === undefined || models.some(m => m.id === p.model)) &&
      (p.fast === undefined || typeof p.fast === "boolean") &&
      typeof p.text === "string" &&
      p.text.length <= 1000 && p.text.trim().length > 0 && p.text.isWellFormed());
}

// Single game per browser. Receipts live outside the rewindable game.
// The private audit is durable even when the disposable review copy is unavailable.
export function localGames(directory, stories, provider) {
  mkdirSync(directory,{recursive:true});
  const db = new DatabaseSync(join(directory,"play.sqlite"));
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS sessions(
      owner TEXT PRIMARY KEY, revision TEXT NOT NULL, game TEXT, claim TEXT, untilMs INTEGER
    );
    CREATE TABLE IF NOT EXISTS attempts(
      owner TEXT, request TEXT, fingerprint TEXT, accepted INTEGER, event TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS accepted_once ON attempts(owner,request) WHERE accepted=1;
  `);
  const lookup = db.prepare("SELECT * FROM sessions WHERE owner=?");
  const catalog = stories.map(({id,title,description,cover,difficulty,duration,art}) =>
    ({id,title,description,cover,difficulty,duration,illustrated:!!art}));
  function view(row) {
    const saved = JSON.parse(row.game);
    const story = stories.find(s => s.id === saved?.id && s.hash === saved.hash);
    const state = saved?.state;
    const reverse = story?.art ? reverseView(story,state.scene) : null;
    return {revision:row.revision, model:provider.name, models:provider.models, stories:catalog, incompatible:!!saved && !story, game:story ? {
      ...(story.art ? {theme:story.art.theme,imageText:pictureText(story,state,reverse),reverse,
        exitMarkers:pictureExitMarkers(story,state.scene,state.history),
        objectTargets:pictureObjectTargets(story,state.scene)} : {}),
      story:story.id, opening:story.opening,
      scene:story.art ? {...state.scene,exits:state.scene.exits.map(exit=>exit.label)} : state.scene,
      history:state.history, outcome:state.outcome,
      canUndo:state.checkpoints.length > 0, paused:!!saved.paused,
    } : null};
  }
  function open(token) {
    let row = uuid(token) && lookup.get(digest(token));
    if (!row) {
      token = randomUUID();
      db.prepare("INSERT INTO sessions(owner,revision) VALUES(?,?)").run(digest(token),randomUUID());
      row = lookup.get(digest(token));
    }
    return {token, data:view(row)};
  }

  function picture(token, id, file) {
    const row = uuid(token) && lookup.get(digest(token));
    if (!row?.game) return;
    const {id:active,hash,state} = JSON.parse(row.game);
    const story = stories.find(s => s.id === id && id === active && s.hash === hash);
    if (story?.art && Object.hasOwn(pictureText(story,state),file)) return story.art.assets.get(file).bytes;
  }

  async function act(token, p) {
    if (!valid(p, provider.models)) return {error:"invalid"};
    const owner = uuid(token) && digest(token);
    const row = owner && lookup.get(owner);
    if (!row) return {error:"expired"};
    const model = p.action === "move" ? p.model ?? provider.name : undefined;
    const fast = p.action === "move" ? p.fast ?? true : undefined;
    // A retry must identify the original selection, even after a refresh.
    const fields = [p.revision,p.action,p.story,p.text];
    if (p.playerName !== undefined) fields.push(p.playerName);
    if (p.model !== undefined) fields.push(p.model);
    if (p.fast !== undefined) fields.push(p.fast);
    const fingerprint = digest(JSON.stringify(fields));
    const prior = db.prepare("SELECT fingerprint FROM attempts WHERE owner=? AND request=? AND accepted=1").get(owner,p.id);
    if (prior) return prior.fingerprint === fingerprint ? view(row) : {error:"invalid"};
    if (p.revision !== row.revision) return {error:"stale"};
    const saved = JSON.parse(row.game);
    const starting = p.action === "start";
    const playerName = starting ? p.playerName?.trim() || undefined : saved?.playerName;
    const story = stories.find(s => s.id === (starting ? p.story : saved?.id));
    if (!story) return {error:"invalid"};
    if (!starting && saved.hash !== story.hash) return {error:"expired"};
    const state = starting ? fresh(story.scene,story.art?.images) : saved.state;
    if (p.action === "undo" && !state.checkpoints.length) return {error:"invalid"};
    if (p.action === "move") {
      if (saved.paused) return {error:"unverified"};
      if (state.outcome !== "playing") return {error:"invalid"};
      if (state.history.length >= 100) return {error:"limit"};
    }

    // Reserve this revision before a paid call. A crashed process cannot block
    // a game forever. Two requests of 45 seconds each fit inside this window.
    const claim = randomUUID(), now = Date.now();
    const locked = db.prepare(`UPDATE sessions SET claim=?,untilMs=? WHERE owner=? AND revision=?
      AND (claim IS NULL OR untilMs < ?)`).run(claim,now+150000,owner,p.revision,now);
    if (!locked.changes) return {error:"busy"};
    const run = starting ? randomUUID() : saved.run;
    const audit = {run, at:new Date(now).toISOString(), action:p.action, story:story.id, moduleHash:story.hash,
      model, fast, before:state.history.length, text:p.text,
      receipts:[], proposals:[], batches:[]};
    let next = state;
    try {
      if (p.action === "undo") next = undo(state);
      if (p.action === "move")
        next = await submit(state, {id:p.id, text:p.text}, provider.respond(story,audit,model,fast,playerName),story.art?.images);
    } catch (error) {
      audit.error = error.category ?? "failed";
    }
    const unverified = audit.receipts.some(r=>r.reserved);
    if (unverified) {
      next = state;
      audit.error = "unverified";
    }
    const ok = !audit.error;
    const revision = ok ? randomUUID() : row.revision;
    const game = ok || unverified ? JSON.stringify({
      run,id:story.id,hash:story.hash,playerName,state:next, paused:unverified || (!starting && !!saved.paused),
    }) : row.game;
    const event = JSON.stringify({...audit, elapsedMs:Date.now()-now, accepted:ok,
      turn:next.history.length, memory:next.memory, scene:next.scene, outcome:next.outcome,
      handout:ok && p.action === "move" ? next.history.at(-1).handout : undefined,
      reply:ok && p.action === "move" ? next.history.at(-1).reply : undefined});
    db.exec("BEGIN IMMEDIATE");
    try {
      const updated = db.prepare(`UPDATE sessions SET revision=?,game=?,claim=NULL,untilMs=NULL
        WHERE owner=? AND revision=? AND claim=?`).run(revision,game,owner,row.revision,claim);
      if (!updated.changes) {
        db.exec("ROLLBACK");
        return {error:"stale"};
      }
      db.prepare("INSERT INTO attempts VALUES(?,?,?,?,?)").run(owner,p.id,fingerprint,Number(ok),event);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    try {
      appendFileSync(join(directory, "review-"+run+".jsonl"),event+"\n",{mode:0o600});
    } catch {
      console.warn("Local review copy unavailable. The private audit is in the game database.");
    }
    if (unverified) return {error:"unverified"};
    // A correction can run out of budget after the first call has already settled.
    if (!ok) return {error: audit.error === "gateway" && audit.receipts.every(r=>r.reserved===false) ? "budget" : "failed"};
    return view({game,revision});
  }
  return {open,act,picture,close:()=>db.close()};
}
