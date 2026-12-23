import { readFileSync } from "node:fs";
import { isIP } from "node:net";
import { gunzipSync } from "node:zlib";

function readRanges() {
  const data = gunzipSync(readFileSync(new URL("../../shared/analytics-us.gz", import.meta.url)));
  const date = Date.parse(data.toString("ascii", 0, 10));
  const offset = 14 + data.readUInt32BE(10);
  const v4 = data.subarray(14, offset);
  const v6 = data.subarray(offset + 4);
  if (v4.length % 8 || v6.length % 32 || v6.length !== data.readUInt32BE(offset)) {
    throw Error("Invalid analytics geography data");
  }
  return { date, v4, v6 };
}

// The hosted runtime can read packaged assets during module initialization only.
const ranges = (() => {
  try { return readRanges(); } catch { return undefined; }
})();

function addressBytes(ip: string): Buffer | undefined {
  if (isIP(ip) === 4) return Buffer.from(ip.split(".").map(Number));
  if (isIP(ip) !== 6 || ip.includes("%")) return;
  // Canonical URL formatting converts embedded dotted quads to hex words.
  const canonical = new URL("http://[" + ip + "]/").hostname.slice(1, -1);
  const [left, right] = canonical.split("::");
  const head = left ? left.split(":") : [];
  const tail = right ? right.split(":") : [];
  const words = [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail];
  const bytes = Buffer.from(words.map(word => word.padStart(4, "0")).join(""), "hex");
  return bytes.subarray(0, 12).toString("hex") === "00000000000000000000ffff" ? bytes.subarray(12) : bytes;
}

export function eligible(request: Request, now = Date.now()): boolean {
  if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") return false;
  // Only valid behind the tzCloud router which sets the first address itself.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return false;
  const bytes = addressBytes(ip);
  if (!bytes) return false;
  if (!ranges) return false;
  const age = now - ranges.date;
  if (!(age >= 0 && age < 90 * 86400000)) return false;
  const data = bytes.length === 4 ? ranges.v4 : ranges.v6;
  const stride = bytes.length * 2;
  let low = 0;
  let high = data.length / stride;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const start = mid * stride;
    if (bytes.compare(data, start, start + bytes.length) < 0) high = mid;
    else if (bytes.compare(data, start + bytes.length, start + stride) > 0) low = mid + 1;
    else return true;
  }
  return false;
}

export default {
  fetch(request: Request): Response {
    let allowed = false;
    try {
      allowed = request.method === "GET" && new URL(request.url).pathname === "/api/analytics" && eligible(request);
    } catch { /* Any lookup failure leaves measurement off. */ }
    return Response.json(allowed, { headers: { "Cache-Control": "private, no-store" } });
  },
};
