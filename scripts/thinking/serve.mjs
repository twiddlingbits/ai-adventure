import { fileURLToPath } from "node:url";
import { thinkingServer } from "../../backend/thinking/http.mjs";
import { pairedModel } from "../../backend/thinking/browser-model.mjs";

const port = Number(process.env.ADVENTURE_PORT ?? 5188);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid local port");
const name = process.argv[2] ?? "astra";
const provider = pairedModel(name,{browser:true});
const directory = fileURLToPath(new URL("../../.local-saves/thinking/",import.meta.url));
const server = thinkingServer(directory,provider);
server.listen(port,"127.0.0.1",()=>{
  console.log("Thinking · "+name+" · http://127.0.0.1:"+port+"/");
  console.log("Paid OpenAI play. Private local transcripts enabled. Estimated browser spend $"+
    provider.meter.total().toFixed(6)+" of $"+provider.meter.limit);
});
server.once("close",()=>provider.meter.close());
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal,()=>server.close());
