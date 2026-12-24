import { once } from "node:events";
import { createServer } from "node:http";
import { playerHandler } from "../game-server/local.mjs";

/**
 * @param {string} projectDir
 * @param {{send:(body:string, signal:AbortSignal)=>Promise<Response>, assistant?:boolean, port?:number, playerDir?:string,
 *   onPlaytest?:(row:object)=>void|Promise<void>}} options
 * @returns {Promise<{url:string, close:()=>Promise<void>}>}
 */
export async function startPreviewServer(projectDir, { port = 0, ...options }) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error("Invalid preview port.");
  const server = createServer(async (req, res) => {
    if (req.headers.host !== host || !req.url.startsWith("/")) return res.writeHead(403).end();
    try {
      const request = new Request(url + req.url, {
        method: req.method, headers: req.headers,
        ...(["GET","HEAD"].includes(req.method) ? {} : { body: req, duplex: "half" }),
      });
      const response = await handle(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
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
  let handle;
  try {
    handle = playerHandler(projectDir, options, url);
  } catch (error) {
    await close();
    throw error;
  }
  return { url, close };
}
