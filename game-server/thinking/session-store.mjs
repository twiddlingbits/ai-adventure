import { DatabaseSync } from "node:sqlite";
import { turnLease } from "./tools.mjs";
import { randomUUID } from "node:crypto";
import { mkdirSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { browserActions, digest, fingerprint, uuid, valid } from "./session-actions.mjs";
import { savedPerformance, speechResponse } from "./voice.mjs";
import { savedEffects } from "./effects.mjs";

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
    CREATE INDEX IF NOT EXISTS by_request ON attempts(owner,request);
  `);
  const lookup = db.prepare("SELECT * FROM sessions WHERE owner=?");
  const actions = browserActions(stories,provider);
  const view = row => actions.view(row.revision,JSON.parse(row.game));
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
    return actions.picture(JSON.parse(row.game),id,file);
  }

  async function act(token, p) {
    if (!valid(p, provider.models)) return {error:"invalid"};
    const owner = uuid(token) && digest(token);
    const row = owner && lookup.get(owner);
    if (!row) return {error:"expired"};
    const requestHash = fingerprint(p);
    // An opening with an uncertain charge has no game to pause. Remember the
    // request so a lost response cannot turn a retry into another charge.
    const prior = db.prepare(`SELECT fingerprint,accepted FROM attempts WHERE owner=? AND request=?
      AND (accepted=1 OR json_extract(event,'$.error')='unverified')`).get(owner,p.id);
    if (prior) {
      if (prior.fingerprint !== requestHash) return {error:"invalid"};
      return prior.accepted ? view(row) : {error:"unverified"};
    }
    if (p.revision !== row.revision) return {error:"stale"};
    const saved = JSON.parse(row.game);
    const command = actions.prepare(saved,p);
    if (command.error) return command;
    const {model,fast,starting,playerName,story,state} = command;

    // Reserve this revision before a paid call. A crashed process cannot block
    // a game forever. Include tool continuations and any correction.
    const claim = randomUUID(), now = Date.now();
    const locked = db.prepare(`UPDATE sessions SET claim=?,untilMs=? WHERE owner=? AND revision=?
      AND (claim IS NULL OR untilMs < ?)`).run(claim,now+turnLease(false),owner,p.revision,now);
    if (!locked.changes) return {error:"busy"};
    const run = starting ? randomUUID() : saved.run;
    const audit = {run, at:new Date(now).toISOString(), action:p.action, story:story.id, moduleHash:story.hash,
      model, fast, before:state?.history.length ?? 0, text:p.text,
      receipts:[], proposals:[], batches:[]};
    let next = state;
    try {
      next = await actions.play(p,command,audit);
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
    let game = row.game;
    if (ok) game = JSON.stringify({
      ...savedPerformance(saved,command,next,!!provider.speech),
      ...savedEffects(saved,command,next),
      run,id:story.id,hash:story.hash,playerName,state:next, paused:!starting && !!saved.paused,
    });
    else if (unverified && !starting) game = JSON.stringify({...saved,paused:true});
    const move = ok && p.action === "move" ? next.history.at(-1) : undefined;
    const event = JSON.stringify({...audit, elapsedMs:Date.now()-now, accepted:ok,
      turn:next?.history.length ?? 0, memory:next?.memory, scene:next?.scene, outcome:next?.outcome,
      handout:move?.handout, reply:starting ? next?.opening : move?.reply});
    db.exec("BEGIN IMMEDIATE");
    try {
      const updated = db.prepare(`UPDATE sessions SET revision=?,game=?,claim=NULL,untilMs=NULL
        WHERE owner=? AND revision=? AND claim=?`).run(revision,game,owner,row.revision,claim);
      if (!updated.changes) {
        db.exec("ROLLBACK");
        return {error:"stale"};
      }
      db.prepare("INSERT INTO attempts VALUES(?,?,?,?,?)").run(owner,p.id,requestHash,Number(ok),event);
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
  function speak(token,p) {
    const owner = uuid(token) && digest(token);
    const row = owner && lookup.get(owner);
    if (row) row.game = JSON.parse(row.game);
    return speechResponse(provider,stories,owner,row,p);
  }
  return {open,act,picture,speak,close:()=>db.close()};
}
