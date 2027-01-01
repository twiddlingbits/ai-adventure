import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, relative, sep } from "node:path";
import { aboutEngine } from "../session/create-session.mjs";
import { privateDirectory } from "./assistant.mjs";

// Capture the draft's revision when the preview loads it. A draft need not
// be a repository, and a desktop app may not have Git on its PATH.
function revision(projectDir) {
  // Avoid searching the adventure directory for git.exe or inheriting an
  // unrelated checkout's GIT_DIR, work tree, index or credentials.
  const root = realpathSync(projectDir);
  function outsideDraft(path) {
    const part = relative(root,path);
    return (isAbsolute(part) || part === ".." || part.startsWith(".." + sep)) &&
      !path.toLowerCase().split(sep).includes("node_modules");
  }
  let binary;
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!isAbsolute(dir) || !outsideDraft(dir)) continue;
    try {
      const path = realpathSync(join(dir,process.platform === "win32" ? "git.exe" : "git"));
      if (outsideDraft(path) && lstatSync(path).isFile()) { binary = path; break; }
    } catch { /* Missing or inaccessible PATH entry. */ }
  }
  if (!binary) return {commit:null,dirty:null};
  const env = {
    PATH:dirname(binary),
    SystemRoot:process.env.SystemRoot,
    GIT_CONFIG_GLOBAL:"/dev/null", GIT_CONFIG_NOSYSTEM:"1", GIT_TERMINAL_PROMPT:"0",
  };
  function git(...args) {
    try {
      return execFileSync(binary, ["--no-optional-locks", "-C", root, "-c", "core.fsmonitor=false", ...args], {
        cwd:dirname(process.execPath), env, encoding:"utf8", windowsHide:true, timeout:3000, stdio:["ignore","pipe","ignore"],
      }).trim();
    } catch { return null; }
  }
  const commit = git("rev-parse", "--verify", "HEAD");
  // A locally configured clean filter could otherwise execute during status.
  const config = commit && git("config","--name-only","--list");
  const status = config && !/^filter\./mi.test(config)
    ? git("status", "--porcelain", "--ignore-submodules=all", "--untracked-files=normal", "--", ".") : null;
  return {commit, dirty:status === null ? null : !!status};
}

function reports(projectDir) {
  const directory = join(privateDirectory(projectDir), "playtests");
  if (!lstatSync(directory,{throwIfNoEntry:false})) mkdirSync(directory,{mode:0o700});
  if (!lstatSync(directory).isDirectory()) throw Error("Playtests need a local directory.");
  const ignore = join(directory, ".gitignore");
  if (!lstatSync(ignore,{throwIfNoEntry:false})) writeFileSync(ignore,"*\n",{flag:"wx",mode:0o600});
  if (!lstatSync(ignore).isFile() || !["*","*\n","*\r\n"].includes(readFileSync(ignore,"utf8")))
    throw Error("Keep all private playtest files ignored.");
  return directory;
}

export function playtestHistory(projectDir, sourceDir = projectDir, maxOpen = Infinity) {
  const directory = reports(projectDir);
  // An installed game can sit inside an unrelated checkout owned by the player.
  const git = sourceDir === null ? {commit:null,dirty:null} : revision(sourceDir);
  const toolkit = aboutEngine().version;
  const runs = new Map();

  function finish(session) {
    const run = runs.get(session);
    if (!run) return;
    runs.delete(session);
    closeSync(run.file);
  }

  /** @type {import("../session/types.js").PlaytestObserver} */
  function record(row, {session,story,storyHash,model,revision}) {
    const time = new Date().toISOString();
    let opening;
    // Shared browser visits and restarts have no durable tab identity. Bound
    // open files and let a returning player continue in a new private report.
    const continuing = maxOpen !== Infinity && !runs.has(session) &&
      (row.phase === "move" || row.phase === "undo");
    if (row.phase === "start" || row.phase === "restore" || continuing) {
      finish(session);
      if (runs.size >= maxOpen) finish(runs.keys().next().value);
      const id = randomUUID();
      const path = join(reports(projectDir), time.replaceAll(":","-") + "-" + id + ".jsonl");
      // Never reopen a report by pathname. A failed or redirected write must
      // not send later observations into the preceding adventure's history.
      const file = openSync(path,"wx",0o600);
      // A restored checkpoint can come from a different run or host. Keep
      // turn indices aligned without claiming to have witnessed earlier moves.
      const prior = continuing && row.phase === "undo" ? row.turn + 1 : row.turn;
      runs.set(session, {file, seq:0, branch:Array(prior).fill(null), revisions:new Map()});
      opening = {id, story, storyHash, git, toolkit, model};
    }
    const run = runs.get(session);
    const listen = row.phase==="listen";
    if (listen && !run?.revisions.has(revision)) return;
    if (!run) throw Error("No open playtest report.");
    runs.delete(session);
    runs.set(session,run);
    const undo = row.phase === "undo";
    const seq = ++run.seq;
    const parent = listen ? run.revisions.get(revision) : run.branch.at(-1) ?? null;
    const restored = undo ? run.branch[row.turn] : undefined;
    const event = {time, seq, parent, restored, run:opening, ...row};
    try {
      writeFileSync(run.file, JSON.stringify(event) + "\n");
    } catch (error) {
      finish(session);
      throw error;
    }
    if (listen) return;
    if (revision) run.revisions.set(revision,seq);
    if (undo) run.branch.length = row.turn + 1;
    else run.branch.push(seq);
  }
  return {directory, record, close() { for (const session of runs.keys()) finish(session); }};
}
