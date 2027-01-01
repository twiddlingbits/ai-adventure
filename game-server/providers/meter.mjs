import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { TurnError } from "../../game-master/failure.ts";

const trials = {"04A":1, "04B":2, "04C":3, "04C-play":4, "04D":5, "04G":6};

export function metered({ directory, file, limit, rates, send, receipt, maxTokens, trial, maxBytes = 80000, reserveMultiplier = () => 1 }) {
  if (trial !== undefined && (typeof trial !== "string" || !Object.hasOwn(trials,trial))) throw Error("Unknown trial");
  const path = join(directory, file);
  if (trial && !existsSync(path)) throw Error("Missing shared trial ledger");
  if (!trial) mkdirSync(directory, { recursive: true });
  // One persistent microdollar ledger shared across local processes. A crash,
  // timeout or missing receipt leaves the full reservation charged.
  const db = new DatabaseSync(path);
  const id = trial === undefined ? 1 : trials[trial];
  try {
    db.exec("PRAGMA busy_timeout=2000");
    if (trial) {
      const baseline = db.prepare("SELECT spent FROM meter WHERE id=1").get()?.spent;
      // Each later trial requires at least the verified close of 04A, even in a linked checkout.
      const minimum = trial === "04A" ? 7793772 : 9184259;
      if (!Number.isSafeInteger(baseline) || baseline < minimum) throw Error("Unexpected trial ledger balance");
    } else {
      db.exec("CREATE TABLE IF NOT EXISTS meter(id INTEGER PRIMARY KEY, spent INTEGER)");
    }
    db.prepare("INSERT OR IGNORE INTO meter VALUES(?,0)").run(id);
  } catch (error) {
    db.close();
    throw error;
  }
  const charge = db.prepare("UPDATE meter SET spent=spent+? WHERE id=? AND spent>=0 AND spent+? <= ?");
  const total = () => db.prepare("SELECT spent FROM meter WHERE id=?").get(id).spent / 1e6;
  function transport(record = () => {}) {
    return async (body, signal) => {
      const bytes = Buffer.byteLength(body);
      const request = JSON.parse(body);
      const max = maxTokens(request);
      if (bytes > maxBytes || !Number.isInteger(max) || max < 1 || max > 1024)
        throw new TurnError("invalid_reply");
      // Conservative text-only ceiling, including allowance for wire framing.
      const hold = Math.ceil(((bytes + 2048) * rates.input + max * rates.output) * reserveMultiplier(request));
      if (!charge.run(hold, id, hold, Math.floor(limit * 1e6)).changes) throw new TurnError("gateway");
      const entry = { micros: hold, bytes, reserved: true };
      const start = performance.now();
      try {
        const response = await send(body, signal);
        entry.status = response.status;
        if (response.ok) {
          const result = receipt(await response.clone().json(), request);
          // A trial cannot verify a receipt that contradicts the request.
          // Leave the reservation in place. verifiedTransport stops before play.
          if (result && Number.isSafeInteger(result.micros) && result.micros >= 0 &&
              (!trial || (result.micros <= hold && result.output <= max))) {
            db.prepare("UPDATE meter SET spent=spent+? WHERE id=?").run(result.micros - hold, id);
            Object.assign(entry, result, { reserved: false });
          }
        }
        return response;
      } finally {
        record({ ...entry, elapsedMs: Math.round(performance.now() - start), timedOut: signal?.aborted });
      }
    };
  }
  return { transport, total, limit, close: () => db.close() };
}

// A turn may only use a reply when its charge is accounted for.
export function verifiedTransport(meter, observe) {
  let uncertain = false;
  return async (body, signal) => {
    if (uncertain) throw Error("Unverified receipt");
    let verified = false;
    const result = await meter.transport(entry => {
      verified = entry.reserved === false;
      if (!verified) uncertain = true;
      observe(entry);
    })(body, signal);
    if (!verified) throw Error("Unverified receipt");
    return result;
  };
}
