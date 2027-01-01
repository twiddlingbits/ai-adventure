import { createHash, randomUUID } from "node:crypto";

type Asset = {bytes:Uint8Array, caption?:string, loopStart?:number, stillAt?:number};
type Illustration = {kind:"image"|"video", ref:string, key:string, caption?:string, loopStart?:number, stillAt?:number};

// This opaque display identity cannot be used as a media capability.
export function illustrationKey(build:string,file:string) {
  return createHash("sha256").update(build).update("\0").update(file).digest("hex").slice(0,32);
}

// One capability set per accepted position. The checkpoint records selections,
// never references that would let a different player use a previous session.
export function illustrationAccess(build:string, assets?:Map<string,Asset>) {
  const issued = new Map<string,Illustration>();
  const active = new AbortController();

  function picture(file?:string | null) {
    if (!file) return;
    const asset = assets?.get(file);
    if (!asset) throw Error("Missing illustration.");
    if (!issued.has(file)) issued.set(file,{
      kind:file.endsWith(".webm") ? "video" : "image", ref:randomUUID(), key:illustrationKey(build,file),
      ...(asset.loopStart !== undefined && {loopStart:asset.loopStart}),
      ...(asset.stillAt !== undefined && {stillAt:asset.stillAt}),
      ...(asset.caption && {caption:asset.caption}),
    });
    return {...issued.get(file)!};
  }

  async function openMedia(ref:string, signal:AbortSignal) {
    const cancel = AbortSignal.any([signal,active.signal]);
    cancel.throwIfAborted();
    const match = [...issued].find(([,item]) => item.ref === ref);
    if (!match) throw Error("Media unavailable.");
    const [file,{kind}] = match;
    const {bytes} = assets!.get(file)!;
    let offset = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        cancel.throwIfAborted();
        const chunk = new Uint8Array(bytes.subarray(offset,offset+65536));
        offset += chunk.length;
        controller.enqueue(chunk);
        if (offset === bytes.length) controller.close();
      },
    },{highWaterMark:0});
    return {contentType:kind === "video" ? "video/webm" : "image/webp", body};
  }

  return {picture, openMedia, close() { active.abort(); issued.clear(); }};
}
