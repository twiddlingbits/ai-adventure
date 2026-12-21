import assert from "node:assert/strict";
import test from "node:test";
import { memoryStore, SESSION_TTL_MS } from "../../backend/classic/storage/index.ts";

test("serializes concurrent changes and isolates different keys", async () => {
  const store = memoryStore<number>();
  const results = await Promise.all(Array.from({ length: 20 }, () =>
    store.update("first", (current) => {
      const count = (current ?? 0) + 1;
      return { value: count, result: count };
    })));

  assert.deepEqual(results, Array.from({ length: 20 }, (_, index) => index + 1));
  assert.equal(await store.update("second", (value) => ({ value, result: value })), null);
  assert.equal(await store.update("first", (value) => ({ value, result: value })), 20);
});

test("read-only updates preserve expiration and changes renew it", async () => {
  let time = 0;
  const store = memoryStore<number>(() => time);
  const read = (key: string) => store.update(key, (value) => ({ value, result: value }));
  await store.update("read", () => ({ value: 1, result: undefined }));
  await store.update("changed", () => ({ value: 1, result: undefined }));

  time = SESSION_TTL_MS - 1;
  assert.equal(await read("read"), 1);
  await store.update("changed", () => ({ value: 2, result: undefined }));

  time = SESSION_TTL_MS;
  assert.equal(await read("read"), null);
  assert.equal(await read("changed"), 2);
  time = 2 * SESSION_TTL_MS - 1;
  assert.equal(await read("changed"), null);
});

test("copies JSON across the store boundary and rolls back failed changes", async () => {
  const store = memoryStore<{ count: number }>();
  const source = { count: 1 };
  await store.update("run", () => ({ value: source, result: undefined }));
  source.count = 2;

  await assert.rejects(store.update("run", (current) => {
    assert.ok(current);
    current.count = 3;
    throw new Error("failed");
  }), /failed/);

  const recovered = await store.update("run", (value) => ({ value, result: value }));
  assert.deepEqual(recovered, { count: 1 });
  assert.ok(recovered);
  recovered.count = 4;
  assert.deepEqual(await store.update("run", (value) => ({ value: null, result: value })), {
    count: 1,
  });
  assert.equal(await store.update("run", (value) => ({ value, result: value })), null);
});

test("charges concurrent call reservations against one persistent total", async () => {
  let time = 0;
  const store = memoryStore(() => time);
  assert.equal(await store.reserveCall(0), false);
  assert.equal(await store.reserveCall(1.5), false);
  const reservations = await Promise.all(Array.from({ length: 20 }, () => store.reserveCall(3)));
  assert.equal(reservations.filter(Boolean).length, 3);

  time = 2 * SESSION_TTL_MS;
  assert.equal(await store.reserveCall(3), false);
  assert.equal(await store.reserveCall(4), true);
  assert.equal(await store.reserveCall(4), false);
});
