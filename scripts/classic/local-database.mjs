import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { postgresStore } from "../../backend/classic/storage/postgres.ts";

// A disk-backed PGlite directory must have exactly one owning process.
async function lock(directory) {
  if (!directory) return async () => {};
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const path = directory + "/owner.pid";
  const claim = () => writeFile(path, String(process.pid), { flag: "wx" });
  try {
    await claim();
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const pid = Number(await readFile(path, "utf8"));
    try {
      process.kill(pid, 0);
      throw new Error("This local save directory is already in use.");
    } catch (check) {
      if (check.code !== "ESRCH") throw check;
    }
    await unlink(path);
    await claim();
  }
  return () => unlink(path);
}

// Preserve the hosted pg.Pool and transactions. Omit the directory for disposable tests.
export async function localDatabase(directory) {
  const release = await lock(directory);
  let db, server, store;
  async function close() {
    try {
      await store?.close();
      await server?.stop();
      await db?.close();
    } finally {
      await release();
    }
  }
  try {
    db = await PGlite.create(directory && directory + "/pg");
    const migrations = new URL("../../backend/classic/migrations/", import.meta.url);
    await db.exec("CREATE TABLE IF NOT EXISTS local_migrations (name text PRIMARY KEY)");
    for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
      await db.transaction(async (tx) => {
        const added = await tx.query(
          "INSERT INTO local_migrations VALUES ($1) ON CONFLICT DO NOTHING RETURNING name",
          [name],
        );
        if (added.rows.length) await tx.exec(await readFile(new URL(name, migrations), "utf8"));
      });
    }
    server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
    await server.start();
    store = postgresStore("postgres://postgres@" + server.getServerConn() + "/postgres");
    return { store, close };
  } catch (error) {
    await close();
    throw error;
  }
}
