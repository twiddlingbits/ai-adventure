import { fileURLToPath } from "node:url";
import { thinkingServer } from "../../game-server/thinking/http.mjs";
import { browserModels } from "../../game-server/thinking/browser-model.mjs";

const port = Number(process.env.ADVENTURE_PORT ?? 5188);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid local port");
const provider = browserModels(process.argv.slice(2).find(arg=>!arg.startsWith("--")));
if (process.argv.includes("--voice")) provider.speech = (await import("../../toolkit/voice.mjs")).openSpeech(process.cwd());
const directory = fileURLToPath(new URL("../../.local-saves/thinking/",import.meta.url));
const server = thinkingServer(directory,provider);
server.listen(port,"127.0.0.1",()=>{
  console.log("Thinking · "+provider.name+" · http://127.0.0.1:"+port+"/");
  console.log("Paid OpenAI play. Private local transcripts enabled. Estimated browser spend $"+
    provider.meter.total().toFixed(6)+" of $"+provider.meter.limit);
});
server.once("close",()=>provider.close());
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal,()=>server.close());
