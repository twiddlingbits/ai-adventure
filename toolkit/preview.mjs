import { once } from "node:events";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { pipeline } from "node:stream/promises";
import { join } from "node:path";
import { playerHandler } from "../game-server/local.mjs";
import { playtestHistory } from "./playtest-history.mjs";

/**
 * @param {string} projectDir
 * @param {{send:(body:string, signal:AbortSignal)=>Promise<Response>, assistant?:boolean, port?:number, playerDir?:string,
 *   speech?: import("../game-server/thinking/voice.mjs").Speech,
 *   playtest?:boolean, onPlaytest?:(row:object)=>void|Promise<void>}} options
 * @returns {Promise<{url:string, close:()=>Promise<void>, playtestDirectory?:string}>}
 */
export async function startPreviewServer(projectDir, { port = 0, ...options }) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error("Invalid preview port.");
  if (options.playtest && !existsSync(join(projectDir, "module.md")))
    throw Error("Private playtest history is for Thinking adventures only.");
  const server = createServer(async (req, res) => {
    if (req.headers.host !== host || !req.url.startsWith("/")) return res.writeHead(403).end();
    try {
      const request = new Request(url + req.url, {
        method: req.method, headers: req.headers,
        ...(["GET","HEAD"].includes(req.method) ? {} : { body: req, duplex: "half" }),
      });
      const response = await handle(request);
      if (res.destroyed) return await response.body?.cancel();
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) await pipeline(response.body,res);
      else res.end();
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  const host = "127.0.0.1:" + server.address().port;
  const url = "http://" + host;
  const close = () => new Promise(resolve => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
  let handle, history;
  try {
    if (options.playtest) {
      history = playtestHistory(projectDir);
      server.once("close", history.close);
    }
    if (history || options.onPlaytest) {
      const callback = options.onPlaytest;
      options.onPlaytest = (row, context) => {
        history?.record(row, context);
        return callback?.(row);
      };
      if (history) options.onPlaytest.listen = history.record;
    }
    handle = playerHandler(projectDir, options, url);
  } catch (error) {
    await close();
    throw error;
  }
  return { url, close, ...(history && {playtestDirectory:history.directory}) };
}
