import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Offline source data preparation. See backend/shared/analytics.md for updates.
const snapshot = {
  date: "2026-12-23",
  hashes: [
    "909ffbe86dbc8230ef55a3325fd25c3da0cc4676cc870a3e87148bb8ce1754db",
    "62347a7b3afb595802d0e5b078cddcd264ca0a9b44a012a31de4326c184fc207",
  ],
};
const chunks = [Buffer.from(snapshot.date)];
for (const [index, version] of [4, 6].entries()) {
  const csv = readFileSync("user-country-ipv" + version + "-num.csv.local");
  if (createHash("sha256").update(csv).digest("hex") !== snapshot.hashes[index]) {
    throw Error("Unexpected country database checksum for IPv" + version);
  }
  const stride = version === 4 ? 4 : 16;
  const ranges = [];
  let previous = -1n;
  for (const row of csv.toString().trim().split(/\r?\n/)) {
    const [first, last, country] = row.split(",");
    if (country !== "US") continue;
    if (BigInt(first) <= previous || BigInt(last) < BigInt(first)) throw Error("Unsorted IP ranges");
    previous = BigInt(last);
    for (const value of [first, last]) {
      const hex = BigInt(value).toString(16).padStart(stride * 2, "0");
      if (hex.length !== stride * 2) throw Error("Invalid address");
      ranges.push(Buffer.from(hex, "hex"));
    }
  }
  if (!ranges.length) throw Error("Missing US ranges");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(ranges.length * stride);
  chunks.push(length, ...ranges);
}
writeFileSync("backend/shared/analytics-us.gz", gzipSync(Buffer.concat(chunks)));
