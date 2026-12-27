import { spawnSync } from "node:child_process";
import { existsSync, linkSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join } from "node:path";
import { reviewWebM } from "../game-server/thinking/webm.mjs";
import { videoHome, input, destination } from "./video.mjs";

function ffmpeg(args, probe = false) {
  const local = join(videoHome, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  const binary = process.env.AI_ADVENTURE_FFMPEG ?? (existsSync(local) ? local : "ffmpeg");
  if (process.env.AI_ADVENTURE_FFMPEG && !isAbsolute(binary))
    throw Error("Set AI_ADVENTURE_FFMPEG to an absolute executable path");
  const result = spawnSync(binary,["-nostdin","-hide_banner","-n","-loglevel",probe?"info":"error",...args],
    {windowsHide:true,encoding:"utf8",timeout:300000, cwd:existsSync(videoHome) ? videoHome : dirname(process.execPath)});
  if (result.error?.code === "ENOENT") throw Error("Install FFmpeg or set AI_ADVENTURE_FFMPEG to its full path");
  if (result.error || (!probe && result.status !== 0))
    throw Error("FFmpeg could not process this clip. Check its format, dimensions and available codecs.");
  return result.stderr;
}

function source(file) {
  const path = input(file,[".mp4",".webm"]);
  return ["-protocol_whitelist","file","-f",extname(path).toLowerCase() === ".mp4" ? "mov" : "matroska","-i",path];
}

function stitch(paths,output) {
  if (paths.length < 2) throw Error("Choose at least two clips to join");
  const inputs = paths.map(source);
  const tracks = inputs.map(args=>{
    const info = ffmpeg(args,true);
    if (!/Stream #.*Video:/.test(info)) throw Error("Expected a video track in each clip");
    return /Stream #.*Audio:/.test(info);
  });
  const sound = tracks[0];
  if (tracks.some(v=>v !== sound)) throw Error("Give every clip audio or make them all silent");
  const streams = inputs.map((_,i)=>"["+i+":v:0]"+(sound ? "["+i+":a:0]" : "")).join("");
  const filter = streams+"concat=n="+inputs.length+":v=1:a="+Number(sound)+"[v]"+(sound?"[a]":"");
  ffmpeg([...inputs.flat(),"-filter_complex",filter,"-map","[v]",...(sound ? ["-map","[a]","-c:a","aac"] : []),
    "-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart","-map_metadata","-1",output]);
}

function prepare(opts,out,sound) {
  const start = opts["loop-start"] === undefined ? undefined : Number(opts["loop-start"]);
  if (start !== undefined && (!Number.isFinite(start) || start < 0)) throw Error("Use nonnegative loop seconds");
  const rate = Number(opts.kbps ?? 2500);
  if (!Number.isInteger(rate) || rate < 50 || rate > 50000) throw Error("Choose 50 to 50000 kbps");
  const args = source(opts.video);
  for (const pass of [1,2]) {
    ffmpeg([...args,"-map","0:v:0","-an","-map_metadata","-1","-c:v","libvpx-vp9","-pix_fmt","yuv420p",
      "-b:v",rate+"k","-deadline","good","-cpu-used","2","-threads","6","-row-mt","1","-tile-columns","2",
      ...(start ? ["-force_key_frames",String(start)] : []),"-pass",String(pass),"-passlogfile",join(dirname(out),"stats"),
      ...(pass === 1 ? ["-f","null","-"] : [out])]);
  }
  if (statSync(out).size > 4*1024*1024) throw Error("Video exceeds 4 MiB. Reduce --kbps or shorten the clip.");
  reviewWebM(readFileSync(out),start);
  if (sound) {
    ffmpeg([...args,"-map","0:a:0","-vn","-map_metadata","-1","-c:a","libmp3lame","-b:a","192k",sound]);
    if (statSync(sound).size > 1024*1024) throw Error("Event sound exceeds 1 MiB. Shorten the clip.");
  }
}

export function editVideo(action,opts,paths) {
  const outputs = [destination(opts.output, {"final-frame":".png",stitch:".mp4",prepare:".webm"}[action])];
  if (opts.audio) outputs.push(destination(opts.audio,".mp3"));
  const folders = [];
  try {
    // Stage each export beside its destination. Never let FFmpeg overwrite a source or a prior cut.
    const temp = outputs.map(path=>{
      const dir = mkdtempSync(join(dirname(path),".video-"));
      folders.push(dir);
      return join(dir,basename(path));
    });
    if (action === "stitch") stitch(paths,temp[0]);
    else if (action === "final-frame") {
      ffmpeg([...source(opts.video),"-map","0:v:0","-an","-fps_mode","passthrough","-update","1",temp[0]]);
    } else prepare(opts,...temp);
    for (const [i,path] of outputs.entries()) linkSync(temp[i],path);
    return "Saved " + outputs.join(" and ");
  } finally {
    for (const dir of folders) rmSync(dir,{recursive:true,force:true});
  }
}
