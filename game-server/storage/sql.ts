import { SESSION_TTL_MS, type Store } from "./index.ts";

// Both drivers return rows. pg calls the update count rowCount and PGlite
// calls it affectedRows. Neither driver owns the session rules.
export interface Connection {
  query<Row extends Record<string, unknown>>(sql: string, values?: unknown[]): Promise<{
    rows: Row[];
    rowCount?: number | null;
    affectedRows?: number;
  }>;
}
type Transaction = <R>(work: (client: Connection) => Promise<R>) => Promise<R>;

// Log only a fixed phase and a driver code, never credentials, queries or saves.
export function report(phase: string, error: unknown): never {
  const code = (error as { code?: unknown })?.code;
  console.error("Game storage", phase,
    typeof code === "string" && /^[A-Z0-9_]{4,32}$/.test(code) ? code : "unknown");
  throw error;
}

export function sqlStore<T>(db: Connection, transaction: Transaction, ttl: number | null = SESSION_TTL_MS): Store<T> {
  return {
    async update(key, change) {
      // Keep cleanup outside the transaction so it never holds other session locks.
      await db.query(
        "DELETE FROM game_sessions WHERE session_key IN (" +
          "SELECT session_key FROM game_sessions WHERE expires_at <= clock_timestamp() " +
          "ORDER BY expires_at LIMIT 64 FOR UPDATE SKIP LOCKED)",
      ).catch(error => report("cleanup", error));

      return transaction(async client => {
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
                "expires_at = COALESCE(clock_timestamp() + $3::bigint * interval '1 millisecond', 'infinity'::timestamptz) " +
                "WHERE session_key = $1",
              [key, json, ttl],
            );
          }
        }
        return result;
      });
    },

    async reserveCall(maxTotal) {
      if (!Number.isSafeInteger(maxTotal) || maxTotal <= 0) return false;
      const reservation = await db.query(
        "UPDATE game_model_budget SET calls = calls + 1 WHERE singleton AND calls < $1",
        [maxTotal],
      );
      return (reservation.rowCount ?? reservation.affectedRows) === 1;
    },
  };
}
