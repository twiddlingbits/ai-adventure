import { createHash } from "node:crypto";

// Call only after checking this file against the visitor's saved view, even
// for revalidation and seeking. The story owns immutable buffers.
const digests = new WeakMap();
const privateHeaders = {
  "Cross-Origin-Resource-Policy":"same-origin",
  "X-Content-Type-Options":"nosniff",
};

export function pictureResponse(bytes, file, request) {
  if (!file.endsWith(".webm")) return new Response(bytes, {headers:{
    ...privateHeaders, "Content-Type":"image/webp", "Cache-Control":"private, no-store",
  }});

  let tag = digests.get(bytes);
  if (!tag) {
    tag = '"' + createHash("sha256").update(bytes).digest("hex") + '"';
    digests.set(bytes,tag);
  }
  const headers = {
    ...privateHeaders, "Content-Type":"video/webm", "Accept-Ranges":"bytes",
    "Cache-Control":"private, no-cache, must-revalidate", "Vary":"Cookie", "ETag":tag,
  };
  const validators = request.get("if-none-match")?.split(",").map(value=>value.trim().replace(/^W\//,""));
  if (validators?.includes(tag) || validators?.includes("*")) return new Response(null,{status:304,headers});

  const size = bytes.length, range = request.get("range");
  // A player asks for a single interval. Ignore unsupported units or
  // multipart requests, and send a fresh copy after a changed validator.
  const match = range?.match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || (!match[1] && !match[2]) || (request.has("if-range") && request.get("if-range") !== tag))
    return new Response(bytes,{headers:{...headers,"Content-Length":String(size)}});

  const first = match[1] ? Number(match[1]) : Math.max(0,size - Number(match[2]));
  const last = match[1] && match[2] ? Math.min(size-1,Number(match[2])) : size-1;
  if (first > last) return new Response(null,{status:416,headers:{
    ...headers, "Content-Range":"bytes */"+size, "Content-Length":"0",
  }});
  return new Response(bytes.subarray(first,last+1),{status:206,headers:{
    ...headers, "Content-Range":"bytes "+first+"-"+last+"/"+size, "Content-Length":String(last-first+1),
  }});
}
