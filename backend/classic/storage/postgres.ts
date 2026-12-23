import { Pool } from "pg";
import { SESSION_TTL_MS } from "./index.ts";
import type { Store } from "./index.ts";

export function postgresStore<T>(url: string): Store<T> & { close(): Promise<void> } {
  const pool = new Pool({
    connectionString: url,
    max: 1,
    connectionTimeoutMillis: 3_000,
    // A transaction pooler can reject statement_timeout as a startup
    // parameter. Bound the client wait and set the server limit in the transaction.
    query_timeout: 5_000,
  });
  // The pool removes failed idle clients. Active query failures reach the caller.
  pool.on("error", () => {});

  // Log only a fixed phase and a driver code, never credentials, queries or saves.
  function report(phase: string, error: unknown): never {
    const code = (error as {code?:unknown})?.code;
    console.error("Game storage", phase,
      typeof code === "string" && /^[A-Z0-9_]{4,32}$/.test(code) ? code : "unknown");
    throw error;
  }

  return {
    close: () => pool.end(),
    async update(key, change) {
      // A separate statement avoids retaining locks on other sessions while
      // processing this one. Skip sessions another worker is changing.
      await pool.query(
        "DELETE FROM game_sessions WHERE session_key IN (" +
          "SELECT session_key FROM game_sessions WHERE expires_at <= clock_timestamp() " +
          "ORDER BY expires_at LIMIT 64 FOR UPDATE SKIP LOCKED)",
      ).catch(error => report("cleanup", error));

      const client = await pool.connect().catch(error => report("connect", error));
      let discardClient = false;
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL statement_timeout = '5s'");

        // Upsert acquires the row lock even when another worker is creating it.
        // The conflict update preserves the existing deadline.
        const { rows: [row] } = await client.query<{ value: T | null }>(
          "INSERT INTO game_sessions AS existing (session_key, expires_at) " +
            "VALUES ($1, clock_timestamp()) " +
            "ON CONFLICT (session_key) DO UPDATE SET expires_at = existing.expires_at " +
            "RETURNING CASE WHEN expires_at > clock_timestamp() THEN value END AS value",
          [key],
        );

        const previousJson = JSON.stringify(row.value);
        const { value, result } = change(row.value);
        if (value === null) {
          await client.query("DELETE FROM game_sessions WHERE session_key = $1", [key]);
        } else {
          const json = JSON.stringify(value);
          if (json !== previousJson) {
            await client.query(
              "UPDATE game_sessions SET value = $2::jsonb, " +
                "expires_at = clock_timestamp() + $3::bigint * interval '1 millisecond' " +
                "WHERE session_key = $1",
              [key, json, SESSION_TTL_MS],
            );
          }
        }

        await client.query("COMMIT");
        return result;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discardClient = true;
        }
        report("transaction", error);
      } finally {
        client.release(discardClient);
      }
    },

    async reserveCall(maxTotal) {
      if (!Number.isSafeInteger(maxTotal) || maxTotal <= 0) return false;

      const reservation = await pool.query(
        "UPDATE game_model_budget SET calls = calls + 1 WHERE singleton AND calls < $1",
        [maxTotal],
      );
      return reservation.rowCount === 1;
    },
  };
}
