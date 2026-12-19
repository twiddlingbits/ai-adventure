import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { postgresStore } from "../backend/storage/postgres.ts";

// The socket keeps the same pg.Pool, SQL, transactions and JSON encoding as the hosted adapter.
// Only the database process and the way migrations start differ.
export async function localDatabase() {
  const db = await PGlite.create();
  const migrations = new URL("../backend/migrations/", import.meta.url);
  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  try {
    for (const name of (await readdir(migrations)).filter(name => name.endsWith(".sql")).sort()) {
      await db.exec(await readFile(new URL(name, migrations), "utf8"));
    }
    await server.start();
  } catch (error) {
    await db.close();
    throw error;
  }
  const store = postgresStore("postgres://postgres@" + server.getServerConn() + "/postgres");
  return {
    store,
    async close() {
      await store.close();
      await server.stop();
      await db.close();
    },
  };
}
