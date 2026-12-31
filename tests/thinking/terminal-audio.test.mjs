import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { createMixer } from "../../toolkit/terminal-audio.mjs";

// Constant left and right samples make the mix and each fade measurable.
// The test never sends audio to a real speaker.
function samples(ms,left,right=left) {
  const pcm = Buffer.alloc(ms*48*4);
  for (let i=0;i<pcm.length;i+=4) {
    pcm.writeInt16LE(left,i);
    pcm.writeInt16LE(right,i+2);
  }
  return pcm;
}

function harness(t) {
  t.mock.timers.enable({apis:["setTimeout","Date"],now:1000});
  const children=[], blocks=[];
  let writable = true;
  const options = {windowsHide:true,env:{PATH:"test"}};
  const mixer = createMixer({
    decoder:"decoder",player:"player",options,
    launch(program,args,settings) {
      assert.equal(settings.env,options.env);
      assert.equal(settings.windowsHide,true);
      assert.equal(settings.stdio[2],"ignore");
      assert.ok(args.includes("pipe:0") && args.includes("s16le"));
      assert.ok(args.includes("-protocol_whitelist") && args.includes("pipe"));
      const child = Object.assign(new EventEmitter(),{
        program, stdin:new PassThrough(), stdout:program==="player" ? null : new PassThrough(),
        kill() { this.killed=true; },
        finish(code=0) { this.exitCode=code; this.emit("close",code); }
      });
      if (program==="player") child.stdin.write = data=>{blocks.push(data); return writable;};
      children.push(child);
      return child;
    },
  });
  t.after(()=>mixer.close());
  function start(channel,source=channel) {
    mixer.start(channel,Buffer.from(source));
    return children.at(-1);
  }
  function advance(count) {
    for (let n=0;n<count;n++) t.mock.timers.tick(20);
  }
  const begin = ()=>t.mock.timers.tick(1);
  return { mixer, start, children, blocks, begin, advance, block:()=>{writable=false;},
    drain:()=>{writable=true; children.find(c=>c.program==="player").stdin.emit("drain");} };
}

test("the terminal fades both effects only over decoded speech and keeps one continuous loop",t=>{
  const {mixer,start,children,blocks,begin,advance}=harness(t);
  const ambience=start("ambience");
  ambience.stdout.write(samples(4,10000,0));
  ambience.finish();
  const event=start("event");
  event.stdout.write(samples(800,0,10000));
  const voice=start("voice");
  begin();
  assert.equal(blocks[0].readInt16LE(0),2000);
  assert.equal(blocks[0].readInt16LE(2),5500);
  // Starting a decoder alone must not duck. A packet split inside a sample
  // still plays the entire narration at unity when the other bytes arrive.
  const words=samples(140,6000);
  voice.stdout.write(words.subarray(0,3));
  advance(1);
  assert.equal(blocks[1].readInt16LE(0),2000);
  voice.stdout.write(words.subarray(3));
  voice.finish();
  advance(3);
  const last = i=>blocks.at(-1).readInt16LE(blocks.at(-1).length-4+i);
  assert.equal(last(0),7500); // 60 ms, halfway down
  assert.equal(last(2),10125);
  advance(4);
  assert.equal(last(0),7000);
  assert.equal(last(2),8750);
  assert.equal(mixer.has("voice"),false);
  const count=children.length;
  start("ambience");
  assert.equal(children.length,count);
  advance(12);
  assert.equal(last(0),1480); // 240 ms into the 500 ms release
  assert.equal(last(2),4070);
  advance(13);
  assert.equal(last(0),2000);
  assert.equal(last(2),5500);
  assert.equal(children.filter(c=>c.program==="player").length,1);
  assert.equal(mixer.has("ambience"),true);
  assert.ok(!event.killed);
});

test("output backpressure bounds prefetch, and the next loop begins before the previous tail runs out",t=>{
  const {start,children,blocks,begin,advance,block,drain}=harness(t);
  const first=start("ambience");
  first.stdout.write(samples(4000,5000));
  assert.equal(first.stdout.isPaused(),true);
  first.finish();
  block();
  begin();
  advance(250);
  assert.equal(blocks.length,1);
  assert.equal(children.length,2);
  drain();
  advance(101);
  const next=children.at(-1);
  assert.equal(next.program,"decoder");
  assert.deepEqual(next.stdin.read(),Buffer.from("ambience"));
  next.stdout.write(samples(4000,10000));
  advance(99);
  assert.equal(blocks[199].readInt16LE(0),1000);
  assert.equal(blocks[200].readInt16LE(0),2000);
});

test("a new voice cancels stale decoding, saturates loud samples and stops ducking on interruption",t=>{
  const {mixer,start,blocks,begin,advance}=harness(t);
  const stale=start("voice","first");
  const current=start("voice","second");
  assert.ok(stale.killed);
  stale.finish(1);
  assert.equal(mixer.has("voice"),true);
  current.stdout.write(samples(300,32767,-32768));
  const event=start("event");
  event.stdout.write(samples(900,10000,-10000));
  begin();
  assert.equal(blocks[0].readInt16LE(0),32767);
  assert.equal(blocks[0].readInt16LE(2),-32768);
  advance(6);
  mixer.stop("voice");
  assert.ok(current.killed);
  advance(1);
  assert.equal(blocks.at(-1).readInt16LE(0),2750);
  advance(25);
  assert.equal(blocks.at(-1).readInt16LE(0),5500);
  assert.ok(!event.killed);
});

test("broken decoders, closed speakers and shutdown leave no child or write behind",t=>{
  const {mixer,start,children,blocks,begin,advance}=harness(t);
  const invalid=start("ambience");
  invalid.finish(1);
  assert.equal(mixer.has("ambience"),false);
  const failed=start("voice");
  failed.emit("error",Error("unavailable"));
  assert.ok(failed.killed);
  const voice=start("voice");
  voice.stdout.write(samples(100,200));
  begin();
  const sink=children.at(-1);
  sink.stdin.emit("error",Error("pipe closed"));
  mixer.close();
  assert.ok(sink.killed && voice.killed);
  start("event");
  advance(5);
  assert.equal(blocks.length,1);
  assert.equal(children.length,4);
});

test("a reply can join several recordings without increasing the background limit",t=>{
  const {mixer,children}=harness(t);
  const joined=Buffer.alloc(12*1024*1024);
  mixer.start("ambience",joined);
  assert.equal(children.length,0);
  mixer.start("voice",joined);
  assert.equal(children.length,1);
  assert.equal(children[0].stdin.read().length,joined.length);
  mixer.close();
});
