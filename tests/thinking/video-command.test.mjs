import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { videoCommand, videoHome } from "../../toolkit/video.mjs";

const name = "projects/123456/locations/us-central1/publishers/google/models/veo-3.1-generate-001/operations/1234-ab";
const mp4 = Buffer.from("000000106674797069736f6d00000000000000096d6f6f7601000000096d64617402","hex");
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+c3MEAAAAASUVORK5CYII=","base64");
const finished = {done:true,response:{videos:[{bytesBase64Encoded:mp4.toString("base64")}]}};

function fixture(t) {
  const folder = mkdtempSync(join(tmpdir(),"video test "));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const file = leaf=>join(folder,leaf);
  const output = file("shot.mp4"), record = file("shot.operation.json");
  const args = ["--project","example-id","--prompt","A ripple crosses the lake","--output",output];
  const run = (params,request=()=>assert.fail("Unexpected request"))=>videoCommand(params,{request});
  return {folder,file,output,record,args,run};
}

test("video previews never request credentials, submit or write to disk",async t=>{
  const {folder,args,run} = fixture(t);
  assert.match(await run(["generate",...args]),/No upload or charge/);
  await assert.rejects(run(["generate",...args,"--accept-cost=false"]),/argument|boolean/);
  await assert.rejects(run(["generate",...args,"--accept-cost","--duration","5"]),/duration/);
  await assert.rejects(run(["generate",...args,"--last-frame","x.png","--accept-cost"]),/start-frame/);
  await assert.rejects(run(["generate",...args,"--ref-image","x.png","--start-frame","x.png","--accept-cost"]),/references/);
  await assert.rejects(run(["generate",...args,"--project","other"]),/Repeated/);
  assert.deepEqual(readdirSync(folder),[]);
});

test("validate output folders, reserved names and media before a paid job",async t=>{
  const {file,args,run} = fixture(t);
  writeFileSync(file("bad.png"),png.subarray(0,8));
  writeFileSync(file("bad.mp4"),mp4.subarray(0,8));
  const paid = ["generate",...args,"--accept-cost"];
  await assert.rejects(run([...paid,"--start-frame",file("bad.png")]),/PNG/);
  await assert.rejects(run(["extend",...args,"--video",file("bad.mp4"),"--bucket","gs://test","--accept-cost"]),/MP4/);
  await assert.rejects(run([...paid,"--operation-file",file("bad.png/op.json")]),/folder|ENOTDIR/);
  if (process.platform==="win32") {
    for (const leaf of ["shot.mp4:stream.json","con.json","sub<N>.json"])
      await assert.rejects(run([...paid,"--operation-file",file(leaf)]),/Windows/);
  }
});

test("one submission uses the selected frames, then recovers the saved operation without resubmission",async t=>{
  const {file,args,output,record,run} = fixture(t);
  writeFileSync(file("a.png"),png);
  const paid = ["generate",...args,"--accept-cost","--start-frame",file("a.png"),"--last-frame",file("a.png")];
  let calls = 0;
  await assert.rejects(run(paid,(url,body)=>{
    if (++calls===1) {
      assert.ok(existsSync(record));
      assert.match(url,/:predictLongRunning$/);
      assert.equal(body.instances[0].lastFrame.bytesBase64Encoded,png.toString("base64"));
      assert.deepEqual(body.instances[0].image,body.instances[0].lastFrame);
      assert.equal(body.parameters.sampleCount,1);
      return {name};
    }
    throw Error("Disconnected");
  }),/Disconnected.*video resume/);
  assert.equal(calls,2);
  assert.deepEqual(JSON.parse(readFileSync(record)),{name});
  await assert.rejects(run(paid),/already exists/);
  const resume = ["resume","--operation-file",record];
  await run(resume,(url,body)=>{
    assert.match(url,/^https:\/\/us-central1-aiplatform\.googleapis\.com\/v1\/projects\/123456\/.*:fetchPredictOperation$/);
    assert.deepEqual(body,{operationName:name});
    return finished;
  });
  assert.deepEqual(readFileSync(output),mp4);
  await assert.rejects(run(resume),/already exists/);
});

test("a lost submission response remains reserved and an untrusted record cannot redirect a request",async t=>{
  const {args,record,run} = fixture(t);
  const paid = ["generate",...args,"--accept-cost"];
  await assert.rejects(run(paid,()=>{throw Error("Lost");}),/Check Google Cloud/);
  await assert.rejects(run(paid),/already exists/);
  const resume = ["resume","--operation-file",record];
  await assert.rejects(run(resume),/Check Google Cloud/);
  writeFileSync(record,JSON.stringify({name:name.replace("us-central1","malicious.example")}));
  await assert.rejects(run(resume),/location/);
  writeFileSync(record,JSON.stringify({name,output:"unused.mp4"}));
  await assert.rejects(run(resume,()=>({done:true,response:{videos:[{bytesBase64Encoded:"AAAAAGZ0eXA="}]}})),/MP4/);
});

test("reference shots submit ordered assets and recover a private Cloud Storage result",async t=>{
  const {file,args,output,run} = fixture(t);
  writeFileSync(file("s.png"),png);
  const ref = ["--ref-image",file("s.png")];
  const urls = [];
  await run(["generate",...args,...ref,...ref,"--accept-cost","--output-gcs","gs://test/out/"],(url,body)=>{
    urls.push(url);
    if (urls.length===1) {
      assert.equal(body.instances[0].referenceImages.length,2);
      assert.equal(body.parameters.storageUri,"gs://test/out/");
      return {name};
    }
    return urls.length===2 ? {done:true,response:{videos:[{gcsUri:"gs://test/out/shot.mp4"}]}} : mp4;
  });
  assert.match(urls[2],/^https:\/\/storage.googleapis.com\/storage\/v1\/b\/test\/o\/out%2Fshot.mp4\?alt=media$/);
  assert.deepEqual(readFileSync(output),mp4);
});

test("extend uploads only on explicit acceptance and never submits after a failed upload",async t=>{
  const {file,args,run,record} = fixture(t);
  writeFileSync(file("start.mp4"),mp4);
  const extend = ["extend",...args,"--video",file("start.mp4"),"--bucket","gs://test/path"];
  assert.match(await run(extend),/retainedUpload/);
  const paid = [...extend,"--accept-cost"];
  await assert.rejects(run([...paid,"--operation-file",file("failed.json")],()=>{throw Error("Failed upload");}),/No Veo job submitted/);
  let upload;
  await run(paid,(url,body)=>{
    if (url.includes("/upload/")) {
      assert.deepEqual(body,mp4);
      upload = new URL(url).searchParams.get("name");
      assert.match(upload,/^path\/veo-inputs\/.*\.mp4$/);
      return {};
    }
    if (url.endsWith(":fetchPredictOperation")) return finished;
    assert.equal(body.instances[0].video.gcsUri,"gs://test/"+upload);
    return {name};
  });
  assert.equal(JSON.parse(readFileSync(record)).uploaded_input,"gs://test/"+upload);
});

test("the toolkit leaves general video edits to the author's editor",async t=>{
  const {run} = fixture(t);
  const help = await run(["--help"]);
  assert.deepEqual(Array.from(help.matchAll(/^  ([a-z-]+) --/gm),match=>match[1]),
    ["generate","extend","resume","prepare"]);
  for (const command of ["final-frame","stitch"]) await assert.rejects(run([command]),/ai-adventure video/);
  await assert.rejects(run(["prepare","extra.mp4","--output","out.webm"]),/positional|argument/i);
});

const ffmpeg = process.env.AI_ADVENTURE_FFMPEG ?? join(videoHome,process.platform==="win32" ? "ffmpeg.exe" : "ffmpeg");
if (existsSync(ffmpeg)) test("real FFmpeg prepares a downloaded clip, exports audio and checks a loop start",async t=>{
  const {file,run,folder} = fixture(t);
  const clip = file("clip with spaces.mp4");
  execFileSync(ffmpeg,["-loglevel","error","-f","lavfi","-i","color=red:s=128x96:r=24:d=2",
    "-f","lavfi","-i","sine=frequency=330:duration=2","-c:v","libx264","-c:a","aac",clip],{windowsHide:true});
  const video = file("out.webm"), audio = file("out.mp3");
  await run(["prepare","--video",clip,"--output",video,"--audio",audio,"--loop-start","1","--kbps","300"]);
  assert.ok(readFileSync(audio).length>1000);
  await assert.rejects(run(["prepare","--video",video,"--output",file("new.webm"),"--audio",file("no.mp3")]),/FFmpeg/);
  assert.ok(!existsSync(file("new.webm")) && !readdirSync(folder).some(f=>f.startsWith(".video-")));
});
