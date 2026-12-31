import { audioWorker } from "./terminal-audio.mjs";
import { spawnSync } from "node:child_process";
import { accessSync, constants, realpathSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, relative, sep } from "node:path";
import { videoHome } from "./video.mjs";
import { detectGraphics, inlinePicture } from "./terminal-graphics.mjs";
import { reviewWebM } from "../game-server/thinking/webm.mjs";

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
}

const env = Object.fromEntries(["PATH","SystemRoot","HOME","USERPROFILE","XDG_RUNTIME_DIR","PULSE_SERVER","LANG"]
  .filter(key=>process.env[key]).map(key=>[key,process.env[key]]));
const options = {windowsHide:true, env, cwd:dirname(process.execPath)};
const pipe = ["-loglevel","error","-protocol_whitelist","pipe","-i","pipe:0"];

// Select the frame *on screen* at the requested time, even between frames or
// during the final hold. A pipe cannot seek backwards from the end of a WebM.
export function stillFrameTime(input,{stillAt,loopStart}) {
  const target = stillAt ?? loopStart ?? Infinity;
  let time = 0;
  reviewWebM(input,loopStart,stillAt,seconds=>{
    if (seconds<=target && seconds>time) time=seconds;
  });
  return time;
}

// Resizes sample the cached RGB pixels without rerunning FFmpeg.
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

// Check explicitly requested tools before opening a full-screen terminal or
// starting a Game Master. Redirected output is always a plain transcript.
export function terminalTools(options, draft, find=binary) {
  const sound=["audio","recorded","voice","sfx","ambience"].filter(key=>options[key]);
  const flags=["images","ansiart",...sound].filter(key=>options[key]);
  const decoder=flags.length ? find("ffmpeg",draft) : undefined;
  const player=sound.length ? find("ffplay",draft) : undefined;
  const without=keys=>keys.map(key=>"--"+key).join(" and ");
  const errors=[];
  if (flags.length && !decoder) errors.push("Install FFmpeg or run again without "+without(flags)+".");
  if (sound.length && !player) errors.push("Install FFplay or run again without "+without(sound)+".");
  if (errors.length) throw Error(errors.join("\n"));
  return {decoder,player};
}

export function audioChannels({recorded,voice,sfx,ambience,audio}) {
  return {voice:!!(audio || recorded || voice),event:!!(audio || sfx),ambience:!!(audio || ambience)};
}

export async function terminalMedia(session, flags) {
  const {images,ansiart,tools}=flags;
  if (!tools) return;

  let decoder=(images || ansiart) && tools.decoder;
  if (process.env.TERM==="dumb" || process.env.NO_COLOR) decoder=undefined;
  const graphics=decoder && images && await detectGraphics();
  if (decoder && images && !graphics) {
    console.error("Inline images unavailable. Use --ansiart for colored character pictures.");
    decoder=undefined;
  }
  const mixer=tools.player && audioWorker({...tools,options});
  const channels=audioChannels(flags);
  if (decoder || mixer) return makePresenter(session,{decoder,graphics,mixer,channels});
}

export function makePresenter(session,{decoder,graphics,mixer,channels}) {
  let picture, pending, closed = false, revision = 0;
  const bytes = async ref => Buffer.from(await new Response((await session.openMedia(ref)).body).arrayBuffer());
  // The same loop can survive many revisions of its media reference.
  let background;
  async function play(channel,ref,id) {
    if (!channels?.[channel] || !ref || closed || id!==revision) return;
    try {
      const data = await bytes(ref);
      if (!closed && id===revision) mixer.start(channel,data);
    } catch { /* Text remains available without audio. */ }
  }
  return {
    async prepare(illustration,result,view) {
      if (closed) return;
      const id = ++revision;
      if (view.ambience?.key!==background) mixer?.stop("ambience");
      background=view.ambience?.key;
      mixer?.stop("event");
      mixer?.stop("voice");
      pending = () => {
        if (!mixer.has("ambience")) void play("ambience",view.ambience?.ref,id);
        void play("event",result.soundEffect,id);
        void play("voice",result.narration,id);
      };
      picture = undefined;
      if (!decoder || !illustration) return;
      try {
        const input = await bytes(illustration.ref);
        if (closed || id!==revision) return;
        const time=illustration.kind==="video" ? stillFrameTime(input,illustration) : 0;
        const trim=time ? "trim=start="+Math.floor(time*1e6)+"us,setpts=PTS-STARTPTS," : "";
        function decode(filters) {
          const frame=spawnSync(decoder,["-copyts",...pipe,"-frames:v","1",...filters,"pipe:1"],
            {...options,input,timeout:4000,maxBuffer:16*1024*1024});
          if (frame.status===0) return frame.stdout;
        }
        if (graphics) picture=inlinePicture(graphics,decode,trim);
        else {
          const rgb=decode(["-vf",trim+"scale=80:40:force_original_aspect_ratio=decrease,pad=80:40:(ow-iw)/2:(oh-ih)/2",
            "-f","rawvideo","-pix_fmt","rgb24"]);
          if (rgb?.length===width*height*3) picture=(columns,rows)=>pictureRows(rgb,columns,rows);
        }
      } catch { /* Unsupported media leaves the public caption in the transcript. */ }
    },
    picture:(columns,rows)=>picture?.(columns,rows) ?? [],
    onPresented() { if (mixer && !closed) pending?.(); pending=undefined; },
    close() {
      closed=true;
      mixer?.close();
    },
  };
}
