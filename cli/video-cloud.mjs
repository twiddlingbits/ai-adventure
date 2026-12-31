import { closeSync, existsSync, fsyncSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { join, extname } from "node:path";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { videoHome, input, destination } from "./video.mjs";

const defaultModel = "veo-3.1-generate-001";
const mime = {".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg"};

function frame(file) {
  const path = input(file,Object.keys(mime),20*1024*1024);
  const data = readFileSync(path);
  const mimeType = mime[extname(path).toLowerCase()];
  const valid = mimeType === "image/png"
    ? data.length > 57 && data.subarray(0,16).toString("hex") === "89504e470d0a1a0a0000000d49484452" &&
      data.readUInt32BE(16) > 0 && data.readUInt32BE(20) > 0 && data.includes("IDAT") &&
      data.subarray(-8).toString("hex") === "49454e44ae426082"
    : data.length > 32 && data.subarray(0,3).toString("hex") === "ffd8ff" &&
      data.includes(Buffer.from("ffda","hex")) && data.subarray(-2).toString("hex") === "ffd9";
  if (!valid) throw Error("Expected a complete PNG or JPEG matching the frame extension");
  return {bytesBase64Encoded:data.toString("base64"), mimeType};
}

// Check the top-level boxes, including the declared lengths, before paying to extend a file.
function checkMp4(data) {
  const invalid = "Expected a complete MP4 video";
  let media = false, movie = false;
  for (let i = 0; i < data.length;) {
    if (i + 8 > data.length) throw Error(invalid);
    const type = data.toString("ascii",i+4,i+8);
    let size = data.readUInt32BE(i) || data.length - i;
    const header = size === 1 ? 16 : 8;
    if (i + header > data.length) throw Error(invalid);
    if (header === 16) size = Number(data.readBigUInt64BE(i+8));
    if (size < header || size > data.length - i || (i === 0 && (type !== "ftyp" || size < header+8)))
      throw Error(invalid);
    if (type === "mdat" && size > header) media = true;
    if (type === "moov" && size > header) movie = true;
    i += size;
  }
  if (!movie || !media) throw Error(invalid);
}

function projectId() {
  if (process.env.GOOGLE_CLOUD_PROJECT) return process.env.GOOGLE_CLOUD_PROJECT;
  const path = join(videoHome,"config.json");
  if (!existsSync(path)) return;
  try { return JSON.parse(readFileSync(path,"utf8").replace(/^\uFEFF/,"")).project; }
  catch { throw Error("Invalid private video config.json"); }
}

function route(project,location,model) {
  if (typeof project !== "string" || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(project))
    throw Error("Provide a Google Cloud project with --project or GOOGLE_CLOUD_PROJECT");
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(location) || !/^veo-[a-z0-9.-]{1,75}$/.test(model))
    throw Error("Invalid Google Cloud location or Veo model");
  const host = location === "global" ? "" : location + "-";
  const resource = "projects/" + project + "/locations/" + location + "/publishers/google/models/" + model;
  return "https://" + host + "aiplatform.googleapis.com/v1/" + resource;
}

// Never accept a host, download URL or local output path from a saved job.
function operation(name) {
  const match = typeof name === "string" &&
    /^projects\/([^/]+)\/locations\/([^/]+)\/publishers\/google\/models\/([^/]+)\/operations\/[a-zA-Z0-9_-]+$/.exec(name);
  if (!match) throw Error("Invalid Veo operation. Check the original submission before retrying.");
  return route(match[1],match[2],match[3]);
}

function storage(uri) {
  const match = typeof uri === "string" && /^gs:\/\/([a-z0-9][a-z0-9_.-]{1,220}[a-z0-9])(?:\/([^?#\r\n]*))?$/.exec(uri);
  if (!match || match[2]?.split("/").some(s => s === "." || s === ".."))
    throw Error("Use a gs://bucket/prefix Cloud Storage URI");
  return {bucket:match[1], object:match[2] ?? ""};
}

function googleRequest() {
  let auth;
  try {
    const { GoogleAuth } = createRequire(import.meta.url)(join(videoHome,"node_modules","google-auth-library"));
    auth = new GoogleAuth({scopes:["https://www.googleapis.com/auth/cloud-platform"]});
  } catch {
    throw Error("Install google-auth-library in ~/.ai-adventure/video as described in the illustration guide");
  }
  return async (url, body, timeout) => {
    let token;
    try { token = await auth.getAccessToken(); } catch { /* Avoid printing authentication details. */ }
    if (!token) throw Error("Google authentication failed. Check Application Default Credentials.",{cause:"before-send"});
    const upload = Buffer.isBuffer(body);
    let response;
    try {
      response = await fetch(url,{
        method:body === undefined ? "GET" : "POST",
        headers:{Authorization:"Bearer " + token,"Content-Type":upload ? "video/mp4" : "application/json"},
        body:upload ? body : JSON.stringify(body), redirect:"error", signal:AbortSignal.timeout(timeout),
      });
    } catch { throw Error("Could not reach Google Cloud"); }
    if (!response.ok) throw Error("Google Cloud HTTP " + response.status);
    try {
      return body === undefined ? Buffer.from(await response.arrayBuffer()) : await response.json();
    } catch { throw Error("Incomplete Google Cloud response"); }
  };
}

async function download(video,request) {
  if (video?.bytesBase64Encoded) return Buffer.from(video.bytesBase64Encoded,"base64");
  if (video?.gcsUri) {
    const {bucket,object} = storage(video.gcsUri);
    if (object) return request("https://storage.googleapis.com/storage/v1/b/" + bucket +
      "/o/" + encodeURIComponent(object) + "?alt=media",undefined,120000);
  }
  throw Error("No downloadable video. Check the operation and any content filtering.");
}

async function poll(name, output, timeout, request) {
  const url = operation(name) + ":fetchPredictOperation";
  const deadline = Date.now()+timeout;
  for (;;) {
    const remaining = deadline-Date.now();
    if (remaining <= 0) throw Error("Polling timed out");
    const job = await request(url,{operationName:name},Math.min(remaining,60000));
    if (job.error) throw Error("Google reports that this job failed");
    if (job.done) {
      const bytes = await download(job.response?.videos?.[0],request);
      checkMp4(bytes);
      writeFileSync(output,bytes,{flag:"wx",mode:0o600});
      return "Saved " + output;
    }
    await delay(Math.max(0,Math.min(10000,deadline-Date.now())));
  }
}

function generation(options,instance,parameters) {
  const {aspect = "16:9", duration = "8", resolution = "720p"} = options;
  if (!["16:9","9:16"].includes(aspect) || !["4","6","8"].includes(duration) ||
      !["720p","1080p","4k"].includes(resolution)) throw Error("Check aspect, duration and resolution in video --help");
  const first = options["start-frame"], last = options["last-frame"], refs = options["ref-image"];
  if (last && !first) throw Error("--last-frame requires --start-frame");
  if (refs && (first || refs.length > 3 || duration !== "8"))
    throw Error("Use up to three references with 8 seconds and no start or end frames");
  if (first) instance.image = frame(first);
  if (last) instance.lastFrame = frame(last);
  if (refs) instance.referenceImages = refs.map(file => ({image:frame(file),referenceType:"asset"}));
  Object.assign(parameters,{aspectRatio:aspect,durationSeconds:Number(duration),resolution});
}

export async function cloudVideo(action,opts,services) {
  const timeout = Number(opts.timeout ?? 1200);
  if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 86400)
    throw Error("Choose a timeout of 1 to 86400 seconds");
  let output, record, name, request;
  if (action === "resume") {
    record = input(opts["operation-file"],[".json"],65536,true);
    try { name = JSON.parse(readFileSync(record,"utf8")).name; }
    catch { throw Error("Incomplete operation record. Check Google Cloud before submitting anything else."); }
    operation(name);
    output = destination(opts.output ?? record.replace(/(?:\.operation)?\.json$/i,".mp4"),".mp4");
    request = services.request ?? googleRequest();
  } else {
    output = destination(opts.output,".mp4");
    record = destination(opts["operation-file"] ?? output.slice(0,-4)+".operation.json",".json");
    const project = opts.project ?? projectId(), location = opts.location ?? process.env.GOOGLE_CLOUD_LOCATION ?? "us-central1";
    const model = opts.model ?? defaultModel;
    const url = route(project,location,model);
    if (!opts.prompt) throw Error("Provide --prompt with the shot to create");
    const instance = {prompt:opts.prompt};
    const parameters = {sampleCount:1, generateAudio:true};
    if (opts["output-gcs"]) {
      storage(opts["output-gcs"]);
      parameters.storageUri = opts["output-gcs"];
    }
    let upload;
    if (action === "generate") generation(opts,instance,parameters);
    else {
      const {bucket,object} = storage(opts.bucket);
      const path = input(opts.video,[".mp4"]);
      const bytes = readFileSync(path);
      checkMp4(bytes);
      const key = [object.replace(/\/+$/,""),"veo-inputs",randomUUID()+".mp4"].filter(Boolean).join("/");
      instance.video = {gcsUri:"gs://"+bucket+"/"+key,mimeType:"video/mp4"};
      upload = {bytes,url:"https://storage.googleapis.com/upload/storage/v1/b/"+bucket+
        "/o?uploadType=media&ifGenerationMatch=0&name="+encodeURIComponent(key)};
    }
    const plan = {action,model,project,location,...parameters,
      inputs:[opts["start-frame"],opts["last-frame"],...(opts["ref-image"] ?? []),opts.video].filter(Boolean),
      output,operationFile:record, ...(upload ? {retainedUpload:instance.video.gcsUri} : {})};
    if (!opts["accept-cost"]) return JSON.stringify(plan,null,2) +
      "\nPreview only. No upload or charge. Add --accept-cost for one paid request.";
    request = services.request ?? googleRequest();
    // Reserve the job name even if the connection fails before Google returns the ID.
    const fd = openSync(record,"wx",0o600);
    let submitting = false;
    try {
      if (upload) {
        console.error("Uploading an input that remains in Cloud Storage:",instance.video.gcsUri);
        await request(upload.url,upload.bytes,120000);
      }
      console.error("Submitting one paid Veo job. Keep the private operation file:",record);
      submitting = true;
      const submitted = await request(url+":predictLongRunning",{instances:[instance],parameters},120000);
      name = submitted.name;
      operation(name);
      writeFileSync(fd,JSON.stringify({name,uploaded_input:instance.video?.gcsUri}));
      fsyncSync(fd);
    } catch (error) {
      if (!submitting || error.cause === "before-send")
        throw Error(error.message + ". No Veo job submitted. Check any upload before using a new operation file.");
      throw Error(error.message + ". Check Google Cloud before retrying. A submission may have succeeded.");
    } finally { closeSync(fd); }
  }
  try { return await poll(name,output,timeout*1000,request); }
  catch (error) {
    throw Error(error.message + ". Keep the operation file. Use video resume to check this job without resubmitting.");
  }
}
