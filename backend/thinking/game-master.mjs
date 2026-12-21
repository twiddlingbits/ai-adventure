import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readResponses } from "../shared/openai.ts";
import { TurnError } from "../shared/failure.ts";
import { validEnvelope, validScene } from "../../engine/thinking/session.mjs";
import { applyBatch } from "../../engine/thinking/notebook-edits.mjs";

const instructions = readFileSync(new URL("./game-master.md",import.meta.url),"utf8").replaceAll("\r\n","\n").trim();

export function gameMaster(module, model, send, {effort = "low", observeBatch = () => {}, proposal: record} = {}) {
  if (typeof module !== "string" || !module.trim() || module.length > 12000) throw Error("Invalid module size");
  // Only the instructions and complete story are shared across plays.
  const prefix = [
    {role: "developer", content: instructions},
    {role: "user", content: [
      {type: "input_text", text: JSON.stringify({module}), prompt_cache_breakpoint: {mode: "explicit"}},
    ]},
  ];
  const cacheKey = "thinking-" + createHash("sha256").update(JSON.stringify(prefix)).digest("hex").slice(0, 32);
  return async ({ memory, scene = null, recent, text }) => {
    const input = [...prefix, {role: "user", content: JSON.stringify({notebook: memory, scene, recent, command: text})}];
    for (let round = 0; round < 2; round++) {
      const body = {
        model, store: false, service_tier: "default",
        prompt_cache_key: cacheKey, prompt_cache_options: {mode: "explicit", ttl: "30m"},
        reasoning: { effort }, max_output_tokens: 1024,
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
      // A bad or missing scene can be corrected just like a rejected notebook edit.
      if (!validEnvelope({...proposal, scene:null}, "edits")) throw new TurnError("invalid_reply");
      const { edits, reply, outcome, scene: replacement } = proposal;
      record?.({edits, reply, outcome, scene:replacement});
      const change = replacement === null || validScene(replacement)
        ? applyBatch(memory, edits)
        : {error:"Return scene as the complete six-field public display within the limits, or null if unchanged."};
      if (!change.error) {
        observeBatch({operations: edits.map(e => Object.keys(e).find(k => k !== "replace")),
          patterns: edits.filter(e => e.pattern)});
        return {reply, outcome, scene:replacement, memory: change.notebook === memory ? null : change.notebook};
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
