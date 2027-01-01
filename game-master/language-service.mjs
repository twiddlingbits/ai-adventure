import { TurnError } from "../game-server/failure.ts";
import { instructions, illustratedInstructions, judge } from "./proposal.mjs";

// A language-only host offers one JSON reply per request, without provider
// tool calls. Keep the same private instructions and single correction limit.
const withoutTools = prompt => prompt.replace(/## Optional private tools\n[\s\S]*?(?=## Return one response)/, "");

export function languageGameMaster(module, callLanguageModel, signal, images) {
  const task = withoutTools(images ? illustratedInstructions : instructions);
  return async ({phase, memory, text = undefined, ...context}) => {
    const frame = {module, images, phase, notebook:memory, ...context, command:text};
    let repair;
    for (;;) {
      signal?.throwIfAborted();
      const raw = await callLanguageModel({instructions:task, input:JSON.stringify({...frame, ...repair}), signal});
      signal?.throwIfAborted();
      let proposal;
      try { proposal = JSON.parse(raw); }
      catch { throw new TurnError("invalid_reply"); }
      const {answer, correction} = judge(proposal,{starting:phase === "start", memory, images});
      if (answer) return answer;
      if (repair) throw new TurnError("invalid_reply");
      repair = {correction, rejected:proposal};
    }
  };
}
