import { readThinkingFolder } from "../game-server/thinking/folder.mjs";
import { createSession } from "../game-server/thinking/session-api.mjs";
import { playPlain } from "../player/terminal/plain.ts";
import { playAnsi, scene } from "../player/terminal/ansi.ts";
import { supportsAnsi } from "../player/terminal/terminal.ts";
import { formatReply } from "../player/terminal/format.ts";
import { playtestHistory } from "./playtest-history.mjs";
import { terminalMedia } from "./terminal-media.mjs";

const help = "Type your move in your own words. Commands: :scene, :reverse, :undo, :save, :restore, :restart, :quit.";
const join = (...lines) => lines.filter(Boolean).join("\n\n");
const endOptions = "Type :undo, :restart or :quit.";

export function thinkingHost(session, media, close) {
  let checkpoint;
  const view = () => session.getPlayerView();
  function summary(current) {
    return [current.location.name,...scene(current),current.location.illustration?.caption].filter(Boolean).join("\n");
  }
  async function present(result, message, previous) {
    const current = view();
    if (result.status === "blocked") return {text:message || "No move to undo."};
    const art = result.parts.find(part=>part.type==="illustration")?.illustration;
    await media?.prepare(art ?? current.location.illustration, result, current);
    const ending = current.outcome==="victory" ? "Victory!" : current.outcome==="defeat" ? "Defeat." : "";
    const reply = join(message,formatReply(result.parts));
    const options = ending && ending+" "+endOptions;
    const text = join(reply,options);
    if (previous && summary(previous)===summary(current)) return {text};
    return {text:join(reply,summary(current),options), besideScene:{text,location:current.location}};
  }
  async function control(text,illustration) {
    const current = view();
    await media?.prepare(illustration ?? current.location.illustration,{},current);
    return {text};
  }
  return {
    title:view().title, titleCredit:"Made with AI Adventure Kit", view,
    openingMessage:"The Game Master is getting ready…",
    start:async()=>present(await session.start()),
    async input(line, onOpening) {
      const current = view();
      const input = line.trim().toLowerCase();
      // During play, unprefixed words are always moves for the Game Master.
      const command = current.screen==="end" && ["undo","restart","quit"].includes(input) ? ":"+input : input;
      switch (command) {
        case ":quit": return null;
        case ":help": return {text:help};
        case ":scene": return control(summary(current));
        case ":reverse": {
          const reverse = current.location.reverseView;
          return reverse ? control(reverse.caption,reverse) : {text:"No reverse view here."};
        }
        case ":save": checkpoint=session.snapshot(); return {text:"Checkpoint saved for this session."};
        case ":restore": return checkpoint ? present(session.restore(checkpoint),"Checkpoint restored.") :
          {text:"No checkpoint yet. Type :save to set one."};
        case ":undo": return current.canUndo ? present(session.undo(),"Move undone.") : {text:"No move to undo."};
        case ":restart":
          onOpening?.();
          return present(await session.reset());
      }
      if (!command || command.startsWith(":")) return {text:help};
      if (current.screen==="end") return {text:"The adventure has ended. "+endOptions};
      if (line.length>1000) return {text:"Please keep your move under 1,001 characters."};
      if (current.turn>=100) return {text:"Move limit reached. Type :undo, :restart or :quit."};
      try {
        return await present(await session.execute(line),null,current);
      } catch {
        return {text:"The Game Master could not answer. Check the connection and try again."};
      }
    },
    picture:media?.picture, onPresented:media?.onPresented,
    close() { media?.close(); close?.(); },
  };
}

export async function runTerminal(dir, options, send, bridge) {
  const stop = new AbortController();
  const provider = {assistant:!options.openai,send:(body,signal) =>
    send(body,AbortSignal.any([signal,stop.signal]))};
  const close = () => { stop.abort(); bridge?.close(); };
  try {
    return await playTerminal(dir,{...options,provider,close});
  } finally { close(); }
}

export async function playTerminal(dir,options) {
  const adventure = readThinkingFolder(dir);
  // Live-only playback must never substitute prerecorded passages.
  if (options.voice && !options.recorded && !options.audio) delete adventure.narration;
  const history = options.playtest ? playtestHistory(options.playerDir ?? dir,options.playerDir ? null : dir) : undefined;
  if (history) console.error("Private playtest history:",history.directory);
  const onPlaytest = history && Object.assign((...args)=>history.record(...args),{listen:history.record});
  const session = createSession(adventure,{provider:options.provider,speech:options.speech,onPlaytest});
  const media = await terminalMedia(session, options);
  const host = thinkingHost(session,media,options.close);
  try {
    console.error(options.gmHint ?? (options.openai ? "OpenAI · paid · limit 100 API requests per session" :
      "Assistant GM. Follow AGENTS.md and run npx aak gm next --wait in the adventure folder."));
    console.error(help);
    if (options.ansi && supportsAnsi()) {
      await media?.prepare(host.view().illustration,{},host.view());
      await playAnsi(host);
    } else await playPlain(host);
  } finally {
    media?.close();
    history?.close();
  }
}
