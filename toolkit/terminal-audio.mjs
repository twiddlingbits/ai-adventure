import { Worker, parentPort, workerData } from "node:worker_threads";
import { spawn } from "node:child_process";
import { effectGain, fadeTime } from "../player/shared/audio-mix.mjs";

// Decode into bounded queues of interleaved 16-bit stereo. One audio clock
// mixes all three tracks, including gain changes within a block of samples.
const rate = 48000, blockMs = 20, blockBytes = rate * 4 * blockMs / 1000;
// Four seconds of ambience cover decoder startup even on busy machines.
const highWater = blockBytes * 200;
const source = ["-protocol_whitelist","pipe","-i","pipe:0"];
const pcm = ["-f","s16le","-ar",String(rate),"-ch_layout","stereo"];

function fader(loop) {
  const normal = effectGain(loop,false), soft = effectGain(loop,true);
  const step = speaking => (normal-soft)*1000/(rate*fadeTime(speaking));
  const attack = step(true), release = step(false);
  let gain = normal;
  return speaking => gain = speaking ? Math.max(soft,gain-attack) : Math.min(normal,gain+release);
}

function terminate(child) {
  if (!child) return;
  child.stdin.destroy();
  child.stdout?.destroy();
  if (child.exitCode == null && !child.killed) child.kill("SIGKILL");
}

export function createMixer({decoder,player,options,launch=spawn}) {
  const tracks = new Map();
  const backgroundGain = fader(true), eventGain = fader(false);
  let output, timer, next = 0, tail = 0, blocked = false, closed = false;

  function stop(channel) {
    const track = tracks.get(channel);
    tracks.delete(channel);
    terminate(track?.child);
  }
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    for (const channel of tracks.keys()) stop(channel);
    terminate(output);
  }

  function schedule() {
    if (closed || blocked || timer || (!tracks.size && !tail)) return;
    const now = Date.now();
    if (next < now-blockMs || next > now+blockMs) next = now;
    timer = setTimeout(write, Math.max(0,next-now));
  }

  function write() {
    timer = undefined;
    if (closed) return;
    try {
      if (!output) {
        output = launch(player,["-nodisp","-autoexit","-loglevel","error","-probesize","32",
          "-analyzeduration","1",...pcm,...source], {...options,stdio:["pipe","ignore","ignore"]});
        output.on("error",close);
        output.on("close",close);
        output.stdin.on("error",close);
        output.stdin.on("drain",()=>{ blocked=false; schedule(); });
      }
      const voice = samples("voice"), ambience = samples("ambience"), event = samples("event");
      const mix = Buffer.alloc(blockBytes);
      for (let i=0;i<blockBytes;i+=4) {
        const speaking = i<voice.length;
        const a = backgroundGain(speaking), e = eventGain(speaking);
        for (let j=i;j<i+4;j+=2) {
          const sample = (speaking ? voice.readInt16LE(j) : 0)
            + (i<ambience.length ? a*ambience.readInt16LE(j) : 0)
            + (i<event.length ? e*event.readInt16LE(j) : 0);
          mix.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(sample))),j);
        }
      }
      // Finish the release and flush the final packet, then idle until a new track.
      tail = tracks.size || voice.length || event.length || ambience.length ?
        Math.ceil(fadeTime(false)/blockMs) : Math.max(0,tail-1);
      blocked = !output.stdin.write(mix);
      next += blockMs;
      schedule();
    } catch { close(); }
  }

  const silence = Buffer.alloc(0);
  function samples(channel) {
    const track = tracks.get(channel);
    if (!track || track.priming) return silence;
    if (track.repeat && track.queue.length<blockBytes) track.queue=Buffer.concat([track.queue,track.repeat]);
    const size = Math.min(blockBytes,track.queue.length - track.queue.length%4);
    const block = track.queue.subarray(0,size);
    track.queue = track.queue.subarray(size);
    if (track.queue.length<highWater/2) {
      if (track.refill) decode(channel,track);
      else track.child?.stdout.resume();
    }
    if (!track.child && !track.repeat && track.queue.length<4) stop(channel);
    return block;
  }

  function decode(channel,track) {
    try {
      track.refill = false;
      const child = launch(decoder,["-loglevel","error","-f","mp3",...source,"-map","0:a:0",...pcm,"pipe:1"],
        {...options,stdio:["pipe","pipe","ignore"]});
      track.child = child;
      const current = () => tracks.get(channel)===track && track.child===child;
      const failed = () => { if (current()) stop(channel); };
      child.on("error",failed);
      child.stdin.on("error",failed);
      child.stdout.on("error",failed);
      let decoded = 0;
      child.stdout.on("data",chunk=>{
        if (!current()) return;
        decoded += chunk.length;
        track.queue = Buffer.concat([track.queue,chunk]);
        if (track.queue.length>=highWater) {
          track.priming = false;
          child.stdout.pause();
        }
        if (!track.priming) schedule();
      });
      child.on("close",code=>{
        if (!current()) return;
        track.child = undefined;
        if (code!==0 || !decoded || decoded%4) return stop(channel);
        if (channel==="ambience") {
          // Short loops fit entirely in the prefetch window. For longer ones
          // start decoding the next pass while the previous tail is playing.
          if (track.priming) {
            track.priming = false;
            track.repeat = track.queue;
            while (track.repeat.length<blockBytes) track.repeat=Buffer.concat([track.repeat,track.repeat]);
          } else if (track.queue.length>=highWater/2) track.refill = true;
          else decode(channel,track);
        }
        schedule();
      });
      child.stdin.end(track.data);
    } catch { stop(channel); }
  }

  function start(channel,data) {
    // One reply can join up to eight 4 MiB narration recordings.
    const limit=(channel==="voice" ? 32 : 10)*1024*1024;
    if (closed || !decoder || !player || !["ambience","voice","event"].includes(channel) ||
        !Buffer.isBuffer(data) || !data.length || data.length>limit) return;
    if (channel==="ambience" && tracks.get(channel)?.data.equals(data)) return;
    stop(channel);
    const track = {data,queue:silence,priming:channel==="ambience"};
    tracks.set(channel,track);
    decode(channel,track);
  }
  return { start, stop, has:channel=>tracks.has(channel), close };
}

// Large illustrations can take longer than an audio block to decode and draw.
// Keep the audio clock off the terminal's event loop.
export function audioWorker({decoder,player,options}) {
  const worker=new Worker(new URL("./terminal-audio.mjs",import.meta.url),{
    workerData:{terminalMixer:true,decoder,player,options},env:options.env,execArgv:[]
  });
  let closed=false, loop=false;
  worker.on("error",()=>{closed=true;});
  worker.on("exit",()=>{closed=true;});
  return {
    start(channel,data) {
      if (closed) return;
      worker.postMessage({channel,data});
      if (channel==="ambience") loop=true;
    },
    has:channel=>!closed && channel==="ambience" && loop,
    stop(channel) {
      if (channel==="ambience") loop=false;
      if (!closed) worker.postMessage({channel});
    },
    close() {
      if (!closed) worker.postMessage({close:true});
      closed=true;
    },
  };
}

if (parentPort && workerData?.terminalMixer) {
  const mixer=createMixer(workerData);
  parentPort.on("message",({channel,data,close})=>{
    if (close) {
      mixer.close();
      parentPort.close();
    } else if (data) mixer.start(channel,Buffer.from(data));
    else mixer.stop(channel);
  });
  parentPort.once("close",mixer.close);
}
