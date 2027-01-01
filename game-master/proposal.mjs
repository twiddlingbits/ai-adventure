import { readFileSync } from "node:fs";
import { TurnError } from "../game-server/failure.ts";
import { validEnvelope, validScene } from "../engine/turns.mjs";
import { applyBatch } from "../engine/notebook-edits.mjs";

export const instructions = readFileSync(new URL("./game-master.md",import.meta.url),"utf8").replaceAll("\r\n","\n").trim();

const illustratedFields = readFileSync(new URL("./illustrated-scene.md",import.meta.url),"utf8").replaceAll("\r\n","\n").trimEnd();
export const illustratedInstructions = instructions.replace(/^  - "exits".*\n/m, "").replace(/^  - "inventory".*$/m, illustratedFields);

// An unusable visual shortcut should not cost the player their move.
// Preserve the label and clear both sides of a duplicate assignment.
function checkMarkers(scene,images) {
  if (!Array.isArray(scene?.exits)) return;
  const allowed = images.find(i=>i.kind==="location" && i.file===scene.image)?.markers ?? [];
  const names = scene.exits.map(e=>e?.marker);
  for (const exit of scene.exits) {
    if (!exit || typeof exit !== "object") continue;
    const name = exit.marker;
    if (!allowed.includes(name) || names.indexOf(name)!==names.lastIndexOf(name)) exit.marker=null;
  }
}

// Keep acceptance independent of the model transport. A failed proposal is
// advisory data for one correction and never changes the accepted notebook.
export function judge(proposal, {starting, memory, draft = memory, images, record}) {
  // A bad or missing scene can be corrected just like a rejected notebook edit.
  const optional = images ? {handout:null,newlySolved:[]} : {};
  if (!validEnvelope({...proposal, scene:null, ...optional}, "edits", images)) throw new TurnError("invalid_reply");
  const { edits, reply, outcome, scene: replacement } = proposal;
  const extras = images ? {handout:proposal.handout, newlySolved:proposal.newlySolved ?? []} : {};
  if (images && !starting && proposal.examined) extras.examined = proposal.examined;
  record?.({edits, reply, outcome, scene:structuredClone(replacement), ...extras});
  if (images) checkMarkers(replacement,images);
  let change;
  if (starting && (replacement === null || outcome !== "playing" ||
      (images && (proposal.handout !== null || !Array.isArray(proposal.newlySolved) || proposal.newlySolved.length)))) {
    change = {error:"Start with a complete scene and outcome playing." +
      (images ? " Use handout null and newlySolved []." : "")};
  } else if (replacement !== null && !validScene(replacement,images)) {
    change = {error: images
      ? "Return a complete eight-field scene. Use a location filename for image, {label,marker} entries for exits and {name,image} entries with object filenames for inventory and visibleObjects. Use null for missing markers or pictures."
      : "Return scene as the complete six-field public display within the limits."};
  } else if (images && !validEnvelope(proposal,"edits",images)) {
    change = {error:"Use handout null or an exact handout filename for evidence just revealed. newlySolved must be [] or up to four brief, nonblank single lines of at most 80 characters."};
  } else change = applyBatch(draft, edits);
  if (change.error) return {correction:{index:change.index, reason:change.error}};
  return {answer:{reply, outcome, scene:replacement, ...extras,
    memory:change.notebook === memory ? null : change.notebook}};
}
