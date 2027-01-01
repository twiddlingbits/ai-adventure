import { readThinkingFolder } from "../adventure/read-folder.mjs";
import { turnLease } from "../game-master/tools.mjs";
import { configuredGame } from "../session/configured.mjs";
import { playtestHistory } from "./playtest-history.mjs";
import { previewCopy } from "./preview-copy.mjs";

// The reference package is installed separately during the local rehearsal.
// Resolve it only when the author explicitly chooses the shared preview.
export async function startPreviewServer(directory, {send, port, assistant = true, speech, playtest}) {
  const { runServer } = await import("universal-adventure-interface/server").catch(error => {
    if (["ERR_MODULE_NOT_FOUND","ERR_PACKAGE_PATH_NOT_EXPORTED"].includes(error.code))
      throw Error("The shared preview needs a local Universal Adventure Interface build with /server. Use aak serve without --uai for the native preview.");
    throw error;
  });
  const story = readThinkingFolder(directory);
  const history = playtest ? playtestHistory(directory,directory,16) : undefined;
  try {
    const onPlaytest = history && Object.assign(history.record,{listen:history.record});
    const game = configuredGame(story, {provider:{send,assistant}, speech, onPlaytest});
    const server = await runServer({...game, port, title:story.title, leaseMs:turnLease(assistant),
      ...previewCopy(assistant,!!speech)});
    return {
      url:server.url, playtestDirectory:history?.directory,
      async close() {
        try { await server.close(); } finally { history?.close(); }
      },
    };
  } catch (error) {
    history?.close();
    throw error;
  }
}
