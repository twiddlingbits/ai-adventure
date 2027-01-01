// Local delivery rehearsal. Keep the installed game read-only, with no model or speech provider.
import { catalogFolder } from "../../scripts/dev/catalog.mjs";
import { startPreviewServer } from "../../cli/shared-preview.mjs";

export function openDragon() {
  return startPreviewServer(catalogFolder("the-dragons-small-lair-thinking"), {
    assistant:true,
    async send(raw) {
      const {input} = JSON.parse(raw);
      const {narration} = JSON.parse(input[1].content[0].text);
      const {phase,command} = JSON.parse(input[2].content);
      const step = phase !== "start";
      const clip = narration.find(c => c.file === (step ? "predecessor.mp3" : "worried-king.mp3"));
      const answer = {reply:clip.text,edits:[],outcome:"playing",handout:null,newlySolved:[],
        performance:{reply:[{file:clip.file}]},
        effects:{ambience:"the-king-looks-worried.mp3",event:step ? "first-path.mp3" : "settling-gold.mp3"},
        scene:{location:step ? "Rocky path" : "Lair",description:"Offline media rehearsal.",
          objective:"Inspect the scene.",optionalObjectives:[],inventory:[],
          image:step ? "first-path.webm" : "lair.webm",
          exits:[{label:"Climb",marker:step ? "up-to-ledge" : "rocky-path"}],
          visibleObjects:[{name:"Sword",image:"sword.webp"}]}};
      if (command?.includes("Sword")) answer.examined = "sword.webp";
      return Response.json({status:"completed",output:[{type:"message",role:"assistant",
        content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
    },
  });
}

if (import.meta.main) {
  const preview = await openDragon();
  console.log(preview.url, "Offline Dragon media rehearsal. Choose Begin, Climb and Undo.");
  for (const event of ["SIGINT","SIGTERM"]) process.once(event,preview.close);
}
