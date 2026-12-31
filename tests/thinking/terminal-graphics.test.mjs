import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { detectGraphics, graphicsMode, encodeSixel, inlinePicture } from "../../toolkit/terminal-graphics.mjs";
import { audioChannels, makePresenter, terminalTools } from "../../toolkit/terminal-media.mjs";
import { pictureRows } from "../../player/terminal/text.ts";

test("graphics detection uses terminal capabilities and keeps typed keys", async()=>{
  const size="\x1b[6;20;10t", attributes="\x1b[?61;4;6;22c";
  assert.deepEqual(graphicsMode({},size+attributes),{protocol:"sixel",height:20,width:10});
  assert.equal(graphicsMode({},attributes),undefined);
  assert.equal(graphicsMode({},size+"\x1b[?64;14c"),undefined);
  assert.equal(graphicsMode({TMUX:"active"},size+attributes),undefined);
  assert.equal(graphicsMode({TERM:"xterm-kitty"},"").protocol,"kitty");
  assert.equal(graphicsMode({TERM_PROGRAM:"ghostty"},"").protocol,"kitty");
  assert.equal(graphicsMode({TERM_PROGRAM:"iTerm.app"},"").protocol,"iterm");
  const input=new PassThrough();
  input.pause();
  input.isTTY=true;
  input.setRawMode=value=>input.isRaw=value;
  const output={isTTY:true,write(query){
    assert.equal(query,"\x1b[16t\x1b[c");
    input.write("é"+size.slice(0,4));
    input.write(size.slice(4)+"\r"+attributes);
  }};
  assert.equal((await detectGraphics(input,output,{})).protocol,"sixel");
  assert.equal(input.read().toString(),"é\r");
  assert.ok(!input.isRaw && input.isPaused());
  assert.equal(input.listenerCount("data"),0);
  await assert.rejects(detectGraphics(input,{...output,write(){input.write("\x03");}},{}),/canceled/);
  assert.ok(!input.isRaw && input.isPaused());
  assert.equal(input.read(),null);
  assert.equal(await detectGraphics(input,{...output,write(){}},{}),undefined);
  assert.equal(input.listenerCount("data"),0);
});

test("real pixels fit the reserved rows and are decoded once per size",()=>{
  // Two 4-pixel scan lines, stored bottom-up. The top row is red.
  const bmp=Buffer.alloc(1078+8);
  bmp.write("BM");
  bmp.writeUInt32LE(1078,10);
  bmp.writeInt32LE(4,18);
  bmp.writeInt32LE(2,22);
  bmp.writeUInt16LE(8,28);
  bmp[56]=255;
  bmp.fill(1,1078,1082);
  const {data}=encodeSixel(bmp);
  assert.ok(data.startsWith('"1;1;4;2#0;2;100;0;0'));
  assert.ok(data.endsWith("$#0!4@$#1!4A"));
  let calls=0;
  const draw=inlinePicture({protocol:"sixel",width:10,height:20},()=>{calls++;return bmp;});
  const out=pictureRows(draw,40,9,true);
  assert.equal(out.bitmap.protocol,"sixel");
  assert.equal(out.lines.length,1);
  assert.ok(out.bitmap.sequence.includes(data));
  assert.deepEqual(pictureRows(draw,40,9,true),out);
  assert.equal(calls,1);
  draw(30,9);
  assert.equal(calls,2);
  assert.throws(()=>encodeSixel(Buffer.alloc(64)),/Invalid terminal bitmap/);
});

test("only requested terminal media require external programs",()=>{
  const missing=()=>undefined, decoder=name=>name==="ffmpeg"?name:undefined;
  assert.doesNotThrow(()=>terminalTools({},".",missing));
  for(const flag of ["images","ansiart","audio","recorded","voice","sfx","ambience"]) {
    assert.throws(()=>terminalTools({[flag]:true},".",missing),new RegExp("Install FFmpeg.*--"+flag));
  }
  assert.throws(()=>terminalTools({audio:true,voice:true},".",decoder),/Install FFplay.*--audio and --voice/);
  assert.equal(terminalTools({images:true},".",decoder).decoder,"ffmpeg");
});

test("each terminal sound option requests only its own authorized media",async()=>{
  for (const [options,expected] of [
    [{recorded:true},["speech"]],[{voice:true},["speech"]],[{ambience:true},["rain"]],
    [{sfx:true},["bell"]],[{audio:true},["rain","bell","speech"]],
    [{sfx:true,ambience:true},["rain","bell"]],[{},[]],
  ]) {
    const fetched=[];
    const mixer={start(){},stop(){},close(){},has(){return false;}};
    const media=makePresenter({async openMedia(ref) {
      fetched.push(ref);
      return new Response("audio");
    }},{channels:audioChannels(options),mixer});
    await media.prepare(null,{narration:"speech",soundEffect:"bell"},{ambience:{key:"rain",ref:"rain"}});
    media.onPresented();
    assert.deepEqual(fetched,expected);
    media.close();
  }
});
