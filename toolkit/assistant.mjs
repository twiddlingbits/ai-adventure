import { randomUUID } from "node:crypto";
import {
  existsSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  renameSync, rmSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const stale = () => Error("This Game Master request is no longer pending. Run gm next again.");
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);

function scratch(projectDir) {
  const path = join(projectDir, ".ai-adventure");
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (info && !info.isDirectory()) throw Error("The private .ai-adventure folder must be a local directory.");
  return path;
}

// Only this adapter translates assistant shorthand. The ordinary Game Master
// still checks every tool argument, narration, hint and notebook edit.
function output(request, answer) {
  if (!object(answer) || answer.id !== request.id) throw stale();
  const count = Object.keys(answer).length;
  if (count === 3 && object(answer.args) && request.tools.some(tool => tool.name === answer.tool)) {
    return { type: "function_call", name: answer.tool, call_id: request.id, arguments: JSON.stringify(answer.args) };
  }
  const text = request.format === "json"
    ? object(answer.json) && JSON.stringify(answer.json)
    : typeof answer.text === "string" && answer.text.trim();
  if (count !== 2 || !text) {
    if (request.format === "json") throw Error("Reply with id and a json object following the Game Master instructions.");
    throw Error(request.tools.length
      ? "Reply with id and text, or id, an offered tool and an args object."
      : "Reply with id and text.");
  }
  return { type: "message", role: "assistant", content: [{ type: "output_text", text }] };
}

export function privateDirectory(projectDir) {
  const root = scratch(projectDir);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(join(root, ".gitignore"), "*\n", { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  return root;
}

export function assistantBridge(projectDir) {
  const root = privateDirectory(projectDir);
  const shutdown = new AbortController();
  const pending = new Set();
  function cleanup(folder) {
    if (!pending.has(folder)) return;
    // A slow writer may still know this path. Invalidate the request before
    // removing the claim, then retry cleanup if its draft is still open.
    rmSync(join(folder, "request.json"), { force: true });
    rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
    pending.delete(folder);
  }
  function close() {
    process.off("exit", close);
    shutdown.abort();
    for (const folder of pending) cleanup(folder);
  }
  process.once("exit", close);

  async function send(body, signal) {
    const stop = signal ? AbortSignal.any([shutdown.signal, signal]) : shutdown.signal;
    stop.throwIfAborted();
    const { instructions, input, tools = [], text } = JSON.parse(body);
    const id = randomUUID();
    const request = { id, instructions, input, tools, format: text?.format?.type === "json_object" ? "json" : "text" };
    const folder = join(scratch(projectDir), `gm-${process.pid}-${id}`);
    mkdirSync(folder, { mode: 0o700 });
    pending.add(folder);
    try {
      const draft = join(folder, "draft");
      writeFileSync(draft, JSON.stringify(request), { mode: 0o600, flag: "wx" });
      renameSync(draft, join(folder, "request.json"));
      const reply = join(folder, "reply.json");
      while (!existsSync(reply)) await delay(100, undefined, { signal: stop });
      stop.throwIfAborted();
      if (!lstatSync(reply).isFile()) throw Error("Expected a local reply file.");
      const answer = JSON.parse(readFileSync(reply, "utf8"));
      return Response.json({ status: "completed", model: "local-assistant", output: [output(request, answer)] });
    } finally {
      cleanup(folder);
    }
  }
  return { send, close };
}

function pendingRequest(projectDir, id) {
  const root = scratch(projectDir);
  if (!existsSync(root)) return;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const match = /^gm-([1-9]\d*)-([a-f0-9-]{36})$/.exec(entry.name);
    if (!entry.isDirectory() || !match || (id && id !== match[2])) continue;
    const folder = join(root, entry.name);
    // A killed preview can leave a directory behind. Never replay its move.
    try { process.kill(Number(match[1]), 0); } catch { continue; }
    try {
      const file = join(folder, "request.json");
      if (!lstatSync(file).isFile()) continue;
      const request = JSON.parse(readFileSync(file, "utf8"));
      if (request.id === match[2] && !existsSync(join(folder, "claimed"))) return { folder, request };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

async function readAnswer(file) {
  const raw = file && file !== "-" ? readFileSync(file, "utf8") : await readStdin();
  try { return JSON.parse(raw.replace(/^\uFEFF/, "")); }
  catch { throw Error("Supply the Game Master reply as a JSON object on stdin or in a UTF-8 file."); }
}

async function readStdin() {
  if (process.stdin.isTTY) throw Error("Pipe a JSON reply to gm reply or pass a file name.");
  let raw = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) raw += chunk;
  return raw;
}

export async function assistantCommand(projectDir, args) {
  const [action, option] = args;
  if (action === "next" && args.length <= 2 && (!option || option === "--wait")) {
    const deadline = Date.now() + (option ? 60_000 : 0);
    let current;
    while (!(current = pendingRequest(projectDir)) && Date.now() < deadline) await delay(200);
    console.log(JSON.stringify(current?.request ?? null));
    return;
  }
  if (action !== "reply" || args.length > 2) throw Error("Use gm next [--wait] or gm reply [file].");
  const answer = await readAnswer(option);
  if (!answer?.id) throw stale();
  const current = pendingRequest(projectDir, answer.id);
  if (!current) throw stale();
  const { folder, request } = current;
  output(request, answer);
  // Two Windows processes can both rename the same open request file.
  // Create one exclusive claim and keep it until the preview removes the folder.
  const draft = join(folder, randomUUID());
  try {
    writeFileSync(draft, JSON.stringify(answer), { mode: 0o600, flag: "wx" });
    const claim = join(folder, "claimed");
    writeFileSync(claim, "", { mode: 0o600, flag: "wx" });
    try {
      if (!existsSync(join(folder, "request.json"))) throw stale();
      renameSync(draft, join(folder, "reply.json"));
    } catch (error) {
      rmSync(claim, { force: true });
      throw error;
    }
  } catch (error) {
    if (["EEXIST", "ENOENT"].includes(error.code)) throw stale();
    throw error;
  } finally {
    rmSync(draft, { force: true });
  }
  console.log(JSON.stringify({ accepted: true }));
}
