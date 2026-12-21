import { readFileSync } from "node:fs";
import { readResponses } from "../shared/openai.ts";
import { TurnError } from "../shared/failure.ts";
import { validEnvelope } from "../../engine/thinking/session.mjs";
import { applyBatch } from "../../engine/thinking/notebook-edits.mjs";

const instructions = readFileSync(new URL("./game-master.md",import.meta.url),"utf8").replaceAll("\r\n","\n").trim();

export function gameMaster(module, model, send, {observeBatch = () => {}, proposal: record} = {}) {
  if (typeof module !== "string" || !module.trim() || module.length > 12000) throw Error("Invalid module size");
  return async ({ memory, recent, text }) => {
    const input = [{role: "user", content: "Respond in JSON.\n" + JSON.stringify({module, notebook: memory, recent, command: text})}];
    for (let round = 0; round < 2; round++) {
      const body = {
        model, instructions, store: false, service_tier: "default",
        reasoning: { effort: "low" }, max_output_tokens: 1024,
        text: { format: { type: "json_object" } }, input,
      };
      const response = await send(JSON.stringify(body), AbortSignal.timeout(45000));
      if (!response.ok) throw new TurnError("gateway");
      const data = await response.json();
      const { parts } = readResponses(data);
      if (parts.length !== 1) throw new TurnError("invalid_reply");
      if (!parts[0].text || parts[0].functionCall) throw new TurnError("invalid_reply");
      let proposal;
      try { proposal = JSON.parse(parts[0].text); }
      catch { throw new TurnError("invalid_reply"); }
      if (!validEnvelope(proposal, "edits")) throw new TurnError("invalid_reply");
      const { edits, reply, outcome } = proposal;
      record?.({edits, reply, outcome});
      const change = applyBatch(memory, edits);
      if (!change.error) {
        observeBatch({operations: edits.map(e => Object.keys(e).find(k => k !== "replace")),
          patterns: edits.filter(e => e.pattern)});
        return {reply, outcome, memory: change.notebook === memory ? null : change.notebook};
      }
      const correction = {index:change.index, reason:change.error};
      observeBatch({ correction });
      if (round) throw new TurnError("invalid_reply");
      // Keep the original frame untouched. The rejected proposal is data,
      // never part of play history or a second game action.
      input.push({role:"user", content:JSON.stringify({correction, rejected:proposal})});
    }
    throw new TurnError("invalid_reply");
  };
}
