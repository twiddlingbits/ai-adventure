// Serve only the packed kit and its runtime dependency to the disposable npm project.
// A worker keeps answering requests while the test runs synchronous npm commands.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parentPort, workerData } from "node:worker_threads";

const packages = new Map(workerData.map(({ manifest, archive }) => ["/" + manifest.name, { manifest, archive }]));
const server = createServer(({ url }, response) => {
  const entry = packages.get(url.replace(/\.tgz$/, ""));
  if (!entry) return response.writeHead(404).end();
  if (url.endsWith(".tgz")) return response.end(readFileSync(entry.archive));
  const { name, version } = entry.manifest;
  const dist = { tarball: origin + url + ".tgz" };
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify({ name, "dist-tags": { latest: version },
    versions: { [version]: { ...entry.manifest, dist } } }));
});
let origin;
server.listen(0, "127.0.0.1", () => {
  origin = "http://127.0.0.1:" + server.address().port;
  parentPort.postMessage(origin);
});
