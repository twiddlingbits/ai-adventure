import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, realpathSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, relative, sep } from "node:path";
import { videoHome } from "./video.mjs";

// Look for installed tools, never an executable in the game's directory.
// The decoder receives media bytes, no filenames, model keys or player input.
function binary(name, draft) {
  function executable(file) {
    if (!file || !isAbsolute(file)) return;
    try {
      const path = realpathSync(file);
      const fromDraft = relative(draft,path);
      if (!isAbsolute(fromDraft) && !fromDraft.startsWith(".."+sep)) return;
      if (path.toLowerCase().split(sep).includes("node_modules")) return;
      accessSync(path,constants.X_OK);
      return path;
    } catch { /* Missing or inaccessible. */ }
  }
  const override = name==="ffmpeg" && process.env.AI_ADVENTURE_FFMPEG;
  const configured = executable(override);
  if (configured) return configured;
  for (const dir of [videoHome,...(process.env.PATH ?? "").split(delimiter)]) {
    if (!isAbsolute(dir) || dir===process.cwd()) continue;
    const path = executable(join(dir,process.platform==="win32" ? name+".exe" : name));
    if (path) return path;
  }
  console.error("Install "+name+" to enable "+(name==="ffplay" ? "audio." : "terminal pictures."));
}

const env = Object.fromEntries(["PATH","SystemRoot","HOME","USERPROFILE","XDG_RUNTIME_DIR","PULSE_SERVER","LANG"]
  .filter(key=>process.env[key]).map(key=>[key,process.env[key]]));
const options = {windowsHide:true, env, cwd:dirname(process.execPath)};
const pipe = ["-loglevel","error","-protocol_whitelist","pipe","-i","pipe:0"];

// Decode one frame. Resizes sample the cached RGB pixels without rerunning FFmpeg.
const width=80, height=40;
export function pictureRows(pixels,columns,rows) {
  if (!pixels || columns<2 || rows<1) return [];
  const w = Math.min(columns,width,rows*4), h = Math.max(1,Math.floor(w/4));
  function color(x,y) {
    const offset = 3*(Math.floor(y*height/(2*h))*width+Math.floor(x*width/w));
    return pixels.subarray(offset,offset+3).join(";");
  }
  return Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    "\x1b[38;2;"+color(x,2*y)+";48;2;"+color(x,2*y+1)+"m▀").join("")+"\x1b[0m");
}

export function terminalMedia(session, {images,audio,voice}, draft) {
  if (!process.stdout.isTTY || !(images || audio || voice)) return;
  const decoder = images && process.env.TERM!=="dumb" && !process.env.NO_COLOR && binary("ffmpeg",draft);
  const player = (audio || voice) && binary("ffplay",draft);
  return makePresenter(session,{decoder,player});
}

export function makePresenter(session,{decoder,player,launch=spawn}) {
  let pixels, pending, closed = false, revision = 0;
  const playing = new Map();
  const bytes = async ref => Buffer.from(await new Response((await session.openMedia(ref)).body).arrayBuffer());
  function stop(channel) {
    playing.get(channel)?.kill();
    playing.delete(channel);
  }
  // Reuse the recording on repeat. A new revision authorizes a new
  // reference, but a continuing background must keep its playback position.
  let background;
  function start(channel,data) {
    if (closed) return;
    const child = launch(player,["-nodisp","-autoexit","-f","mp3",...pipe],
      {...options,stdio:["pipe","ignore","ignore"]});
    playing.set(channel,child);
    child.stdin.on("error",()=>{});
    child.on("error",()=>{});
    child.on("close",code=>{
      if (playing.get(channel)!==child) return;
      playing.delete(channel);
      if (channel==="ambience" && !closed && code===0) start(channel,data);
    });
    child.stdin.end(data);
  }
  async function play(channel,ref,id) {
    if (!ref || closed || id!==revision) return;
    try {
      const data = await bytes(ref);
      if (!closed && id===revision) start(channel,data);
    } catch { /* Text remains available without audio. */ }
  }
  return {
    async prepare(illustration,result,view) {
      if (closed) return;
      const id = ++revision;
      if (view.ambience?.key!==background) stop("ambience");
      background=view.ambience?.key;
      stop("event");
      stop("voice");
      pending = () => {
        if (!playing.has("ambience")) void play("ambience",view.ambience?.ref,id);
        void play("event",result.soundEffect,id);
        void play("voice",result.narration,id);
      };
      pixels = undefined;
      if (!decoder || !illustration) return;
      try {
        const input = await bytes(illustration.ref);
        if (closed || id!==revision) return;
        const frame = spawnSync(decoder,[...pipe,"-frames:v","1","-vf",
          "scale=80:40:force_original_aspect_ratio=decrease,pad=80:40:(ow-iw)/2:(oh-ih)/2",
          "-f","rawvideo","-pix_fmt","rgb24","pipe:1"],{...options,input,timeout:4000});
        if (frame.status===0 && frame.stdout.length===width*height*3) pixels=frame.stdout;
      } catch { /* Unsupported media leaves the public caption in the transcript. */ }
    },
    picture:(columns,rows)=>pictureRows(pixels,columns,rows),
    onPresented() { if (player && !closed) pending?.(); pending=undefined; },
    close() {
      closed=true;
      for (const channel of playing.keys()) stop(channel);
    },
  };
}
