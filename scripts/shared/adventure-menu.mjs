import { browserModels } from "../../game-server/thinking/browser-model.mjs";
import { thinkingApp } from "../../game-server/thinking/http.mjs";
import { openSpeech } from "../../toolkit/voice.mjs";

// One loopback origin, separate API paths, cookies, stores and model settings.
// This plugin is never part of the hosted build or the offline rehearsal.
export function adventureMenu(menu) {
  const provider = browserModels();
  if (process.argv.includes("--voice")) provider.speech = openSpeech(process.cwd());
  const app = thinkingApp(".local-saves/thinking",provider,menu.thinking,menu.classic);
  return {
    name: "local-adventure-menu",
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        if (app.matches(req.url)) return app.handle(req,res);
        if (req.url.startsWith("/classic?")) req.url = "/index.html";
        next();
      });
    },
    closeBundle() {
      app.close();
      provider.close();
    },
  };
}
