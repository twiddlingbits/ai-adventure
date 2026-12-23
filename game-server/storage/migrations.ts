// Keep migration order explicit and resolve each file beside the installed adapter.
export const postgresMigrations: { name: string; url: URL }[] = [
  "001-game-storage.sql",
  "002-guest-saves.sql",
].map(name => ({ name, url: new URL("./migrations/" + name, import.meta.url) }));
