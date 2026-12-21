import { fileURLToPath } from "node:url";
import { thinkingServer } from "./http.mjs";
import { pairedModel } from "./paired.mjs";

const port = Number(process.env.ADVENTURE_PORT ?? 5188);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid local port");
const name = process.argv[2] ?? "astra";
const provider = pairedModel(name,{browser:true});
const directory = fileURLToPath(new URL("../../.local-saves/thinking/",import.meta.url));
const server = thinkingServer(directory,provider);
server.listen(port,"127.0.0.1",()=>{
  console.log("Thinking · "+name+" · http://127.0.0.1:"+port+"/");
  console.log("Paid OpenAI trial. Private local transcripts enabled. Estimated 04C spend $"+
    provider.meter.total().toFixed(6)+" of $"+provider.meter.limit);
});
server.once("close",()=>provider.meter.close());
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal,()=>server.close());
