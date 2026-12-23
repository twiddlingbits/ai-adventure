import { Pool } from "pg";
import type { Store } from "./index.ts";
import { report, sqlStore } from "./sql.ts";
export { postgresMigrations } from "./migrations.ts";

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

  const store = sqlStore<T>(pool, async work => {
    const client = await pool.connect().catch(error => report("connect", error));
    let discardClient = false;
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL statement_timeout = '5s'");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discardClient = true;
      }
      return report("transaction", error);
    } finally {
      client.release(discardClient);
    }
  });
  return { ...store, close: () => pool.end() };
}
