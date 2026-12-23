import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Store } from "./index.ts";
import { postgresMigrations } from "./migrations.ts";
import { sqlStore, type Connection } from "./sql.ts";

// This optional driver also declares a WASM runtime with ambient Emscripten
// types. Keep the Node adapter limited to the four methods it uses.
type LocalConnection = Connection & { exec(sql: string): Promise<unknown> };
type Database = LocalConnection & {
  transaction<R>(work: (tx: LocalConnection) => Promise<R>): Promise<R>;
  close(): Promise<void>;
};
const driver = "@electric-sql/pglite";

// Preserve the original preview's owner.pid and pg/ layout. Only a confirmed
// dead process lets another preview reclaim an existing directory.
async function lock(directory?: string) {
  if (!directory) return async () => {};
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, "owner.pid");
  const claim = () => writeFile(path, String(process.pid), { flag: "wx", mode: 0o600 });
  try {
    await claim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    // Serialize the stale-owner check and removal. A second process must
    // never unlink the first process's replacement lock.
    const guard = join(directory, "reclaim.pid");
    await writeFile(guard, String(process.pid), { flag: "wx", mode: 0o600 }).catch(error => {
      if (error.code === "EEXIST") throw Error("This local save directory is already in use.");
      throw error;
    });
    try {
      const pid = Number(await readFile(path, "utf8"));
      if (!Number.isSafeInteger(pid) || pid <= 0) throw Error("This local save directory is already in use.");
      try {
        process.kill(pid, 0);
        throw new Error("This local save directory is already in use.");
      } catch (check) {
        if ((check as NodeJS.ErrnoException).code !== "ESRCH") throw check;
      }
      await unlink(path);
      await claim();
    } finally {
      await unlink(guard);
    }
  }
  return () => unlink(path);
}

async function migrate(db: Database) {
  await db.exec("CREATE TABLE IF NOT EXISTS local_migrations (name text PRIMARY KEY)");
  for (const { name, url } of postgresMigrations) {
    await db.transaction(async tx => {
      const added = await tx.query(
        "INSERT INTO local_migrations VALUES ($1) ON CONFLICT DO NOTHING RETURNING name",
        [name],
      );
      if (added.rows.length) await tx.exec(await readFile(url, "utf8"));
    });
  }
}

export async function pgliteStore<T>(directory?: string): Promise<Store<T> & { close(): Promise<void> }> {
  const { PGlite }: { PGlite: { create(path?: string): Promise<Database> } } = await import(driver);
  const release = await lock(directory);
  let db: Database | undefined;
  let closing: Promise<void> | undefined;
  async function shutdown() {
    try {
      await db?.close();
    } finally {
      await release();
    }
  }
  try {
    const database = await PGlite.create(directory ? join(directory, "pg") : undefined);
    db = database;
    await migrate(database);
    // A local profile keeps new saves until the player removes them. Existing
    // dated guest rows still respect the deadline they were saved with.
    const store = sqlStore<T>(database, work => database.transaction(work), null);
    return { ...store, close: () => closing ??= shutdown() };
  } catch (error) {
    await shutdown();
    throw error;
  }
}
