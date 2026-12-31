import { createServer } from "node:http";
import { pipeline } from "node:stream/promises";
import { pictureResponse } from "./picture-response.mjs";
import { readFileSync } from "node:fs";
import { localGames } from "./session-store.mjs";
import { browserStories } from "./story-modules.mjs";
import { parseModule } from "./folder.mjs";
import { catalogFolders, sourceFile } from "../shared/adventure-folder.mjs";

// Never serve a directory. In particular, modules and saved notebooks are private.
const assets = new Map([
  ["/", ["../../player/thinking/index.html","text/html"]],
  ["/main.mjs", ["../../player/thinking/main.mjs","text/javascript"]],
  ["/requests.mjs", ["../../player/thinking/requests.mjs","text/javascript"]],
  ["/voice.mjs", ["../../player/thinking/voice.mjs","text/javascript"]],
  ["/effects.mjs", ["../../player/thinking/effects.mjs","text/javascript"]],
  ["/mobile.mjs", ["../../player/thinking/mobile.mjs","text/javascript"]],
  ["/video.mjs", ["../../player/thinking/video.mjs","text/javascript"]],
  ["/style.css", ["../../player/thinking/style.css","text/css"]],
  ["/shared/audio-mix.mjs", ["../../player/shared/audio-mix.mjs","text/javascript"]],
  ["/shared/game-view.mjs", ["../../player/shared/game-view.mjs","text/javascript"]],
  ["/shared/style.css", ["../../player/shared/style.css","text/css"]],
  ["/shared/story-card.js", ["../../player/shared/story-card.js","text/javascript"]],
  ["/bees.svg", ["../../player/thinking/bees.svg","image/svg+xml"]],
  ["/shared/lantern.svg", ["../../player/shared/lantern.svg","image/svg+xml"]],
]);

export function thinkingServer(directory,provider,stories = browserStories()) {
  const games = localGames(directory,stories,provider);
  const audio = !!provider.speech || stories.some(s=>s.narration || s.effects);
  // Only offer the local filter when both published and test stories are present.
  const catalog = new Set(catalogFolders("thinking").map(dir=>
    parseModule(sourceFile(dir,"module.md").toString("utf8")).id));
  const published = stories.map(story=>story.id).filter(id=>catalog.has(id));
  const catalogIds = published.length && published.length < stories.length ? {thinking:published} : undefined;
  const covers = new Map();
  for (const {cover,coverBytes} of stories) {
    if (cover && coverBytes) covers.set("/covers/"+cover,coverBytes);
  }
  async function handle(req,res) {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Content-Security-Policy","default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" +
      (audio ? "; media-src 'self' blob:" : ""));
    res.setHeader("Content-Type","application/json; charset=utf-8");
    const send = (status,data) => res.writeHead(status).end(JSON.stringify(data));
    try {
      if (req.headers.host !== host) return send(403,{error:"invalid"});
      const path = req.url.split("?")[0];
      if (req.method === "GET" && covers.has(path)) {
        res.setHeader("Content-Type","image/webp");
        return res.end(covers.get(path));
      }
      if (req.method === "GET" && assets.has(path)) {
        const [file,type] = assets.get(path);
        const content = readFileSync(new URL(file,import.meta.url));
        res.setHeader("Content-Type",type.startsWith("text/") ? type+"; charset=utf-8" : type);
        return res.end(content);
      }
      const name = "thinking_"+req.socket.localPort;
      const token = req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(name+"="))?.slice(name.length+1);
      const match = req.method === "GET" && /^\/api\/thinking\/images\/([a-z0-9-]+)\/([a-z0-9-]+\.web[pm])$/.exec(req.url);
      if (match) {
        const bytes = games.picture(token,match[1],match[2]);
        if (!bytes) return send(404,{error:"invalid"});
        const response = pictureResponse(bytes,match[2],new Headers(req.headers));
        if (match[2].endsWith(".webp")) response.headers.set("Cache-Control","no-store");
        res.writeHead(response.status,Object.fromEntries(response.headers));
        if (response.body) return await pipeline(response.body,res);
        return res.end();
      }
      if (req.url !== "/api/thinking") return send(404,{error:"invalid"});
      if (req.method === "GET") {
        const visit = games.open(token);
        if (token !== visit.token)
          res.setHeader("Set-Cookie",name+"="+visit.token+"; Path=/api/thinking; HttpOnly; SameSite=Strict; Max-Age=2592000");
        return send(200,{...visit.data,catalogIds});
      }
      if (req.method !== "POST" || req.headers.origin !== "http://"+host ||
          req.headers["content-type"]?.split(";")[0] !== "application/json")
        return send(403,{error:"invalid"});
      let size=0;
      const chunks=[];
      for await (const chunk of req) {
        size+=chunk.length;
        if (size>8192) return send(413,{error:"invalid"});
        chunks.push(chunk);
      }
      let payload;
      try { payload=JSON.parse(Buffer.concat(chunks).toString()); }
      catch { return send(400,{error:"invalid"}); }
      if (audio && payload?.action === "speak") {
        const response = await games.speak(token,payload);
        if (res.destroyed) return await response.body.cancel();
        res.writeHead(response.status,Object.fromEntries(response.headers));
        await pipeline(response.body,res);
        return;
      }
      const result = await games.act(token,payload);
      return send(result.error ? 409 : 200,result);
    } catch {
      if (!res.headersSent) send(500,{error:"unknown"});
    }
  }
  const server = createServer(handle);
  server.once("close",()=>games.close());
  return server;
}
