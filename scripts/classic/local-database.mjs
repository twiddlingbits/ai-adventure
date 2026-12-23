import { pgliteStore } from "../../game-server/storage/pglite.ts";

export async function localDatabase(directory) {
  const store = await pgliteStore(directory);
  return { store, close: store.close };
}
