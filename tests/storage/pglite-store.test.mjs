import { spawnSync } from 'node:child_process';
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgliteStore } from "../../game-server/storage/pglite.ts";
import { postgresMigrations } from "../../game-server/storage/postgres.ts";

const read = (store, key) => store.update(key, value => ({ value, result: value }));

test("the PostgreSQL manifest lists every migration in order", async () => {
  const folder = new URL("../../game-server/storage/migrations/", import.meta.url);
  const names = (await readdir(folder)).filter(file => file.endsWith(".sql")).sort();
  assert.deepEqual(postgresMigrations.map(entry => entry.name), names);
  for (const { name, url } of postgresMigrations) assert.equal(url.href, new URL(name, folder).href);
});

test("PGlite serializes moves and reservations in memory without opening a socket", async t => {
  t.mock.method(Server.prototype, "listen", () => assert.fail("Unexpected socket listener"));
  const store = await pgliteStore();
  t.after(() => store.close());
  const changes = await Promise.all(Array.from({ length: 8 }, () => store.update("first", current => {
    const value = { count: (current?.count ?? 0) + 1 };
    return { value, result: value.count };
  })));
  assert.deepEqual(changes.sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(await read(store, "other"), null);
  await assert.rejects(store.update("first", current => {
    current.count = 10;
    throw Error("Cancel the change");
  }), /Cancel the change/);
  const copy = await read(store, "first");
  assert.equal(copy.count, 8);
  copy.count = 11;
  assert.deepEqual(await store.update("first", current => ({ value: null, result: current })), { count: 8 });
  assert.equal(await read(store, "first"), null);
  for (const cap of [0, -1, 2.5, NaN]) assert.equal(await store.reserveCall(cap), false);
  const charges = await Promise.all(Array.from({ length: 8 }, () => store.reserveCall(2)));
  assert.equal(charges.filter(Boolean).length, 2);
});

test("one owner migrates an existing preview and preserves saves and the budget across restarts", async t => {
  const dir = await mkdtemp(join(tmpdir(), "adventure-pglite-"));
  const owner = join(dir, "owner.pid");
  let store;
  t.after(async () => {
    await store?.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  });

  // A disposable copy of the original one-migration schema. Shut the fixture
  // down before the adapter takes ownership of the directory.
  const db = await PGlite.create(join(dir, "pg"));
  try {
    const first = postgresMigrations[0];
    await db.exec("CREATE TABLE local_migrations (name text PRIMARY KEY)");
    await db.exec(await readFile(first.url, "utf8"));
    await db.query("INSERT INTO local_migrations VALUES ($1)", [first.name]);
    await db.exec(`
      INSERT INTO game_sessions VALUES
        ('active', '{"turn":1}', now() + interval '1 day'),
        ('expired', '{"turn":2}', now() - interval '1 day');
    `);
  } finally {
    await db.close();
  }

  store = await pgliteStore(dir);
  assert.equal(await readFile(owner, "utf8"), String(process.pid));
  await assert.rejects(pgliteStore(dir), /already in use/);
  assert.equal(await read(store, "expired"), null);
  assert.deepEqual(await read(store, "active"), { turn: 1 });
  await store.update("active", () => ({ value: { turn: 3 }, result: null }));
  await assert.rejects(store.update("active", () => ({
    value: "a".repeat(4 * 1024 * 1024), result: null,
  })), { code: "23514" });
  assert.equal(await store.reserveCall(1), true);
  await store.close();
  await assert.rejects(readFile(owner), { code: "ENOENT" });
  // Only inspect this disposable fixture while the adapter is closed.
  const saved = await PGlite.create(join(dir, "pg"));
  try {
    const { rows } = await saved.query("SELECT isfinite(expires_at) AS timed FROM game_sessions WHERE session_key = 'active'");
    assert.deepEqual(rows, [{ timed: false }]);
  } finally {
    await saved.close();
  }
  const old = store;
  store = await pgliteStore(dir);
  await old.close();
  await assert.rejects(pgliteStore(dir), /already in use/);
  assert.deepEqual(await read(store, "active"), { turn: 3 });
  assert.equal(await store.reserveCall(1), false);
  assert.equal(await store.reserveCall(2), true);
});

test("failed startup releases only the lock claimed by this adapter", async t => {
  const dir = await mkdtemp(join(tmpdir(), "adventure-pglite-failure-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const owner = join(dir, "owner.pid");
  await writeFile(join(dir, "pg"), "not a database directory");
  await assert.rejects(pgliteStore(dir));
  await assert.rejects(readFile(owner), { code: "ENOENT" });
  await writeFile(owner, String(process.pid));
  await assert.rejects(pgliteStore(dir), /already in use/);
  assert.equal(await readFile(owner, "utf8"), String(process.pid));
});

test("only one desktop process can reclaim a dead owner's save folder", async t => {
  const dir = await mkdtemp(join(tmpdir(), "adventure-stale-"));
  const child = spawnSync(process.execPath, ["-e", "process.exit(0)"]);
  assert.equal(child.status, 0);
  await writeFile(join(dir, "owner.pid"), String(child.pid));
  const attempts = await Promise.allSettled([pgliteStore(dir), pgliteStore(dir)]);
  const winners = attempts.filter(result => result.status === "fulfilled");
  t.after(async () => {
    for (const winner of winners) await winner.value.close();
    await rm(dir, {recursive: true, force: true, maxRetries: 3});
  });
  assert.equal(winners.length, 1);
  assert.equal(await readFile(join(dir, "owner.pid"), "utf8"), String(process.pid));
  await assert.rejects(pgliteStore(dir), /already in use/);
});
