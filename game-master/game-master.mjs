import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readResponses } from "../game-server/providers/openai.ts";
import { TurnError } from "../game-server/failure.ts";
import { instructions, judge } from "./proposal.mjs";
import { requestTimeout, runTool, thinkingTools, toolLimit } from "./tools.mjs";
import { playtestInstructions, readPlaytest } from "../session/playtest.mjs";
import { voiceInstructions, narrationInstructions } from "../session/performance.mjs";
import { effectInstructions } from "../adventure/effects.mjs";

const illustratedFields = readFileSync(new URL("./illustrated-scene.md",import.meta.url),"utf8").replaceAll("\r\n","\n").trimEnd();
const illustratedInstructions = instructions.replace(/^  - "exits".*\n/m, "").replace(/^  - "inventory".*$/m, illustratedFields);

/**
 * @param {string} module
 * @param {string} model
 * @param {(body: string, signal: AbortSignal) => Promise<Response>} send
 * @param {{images?: object[], playerName?: string, effort?: string, fast?: boolean, localAssistant?: boolean,
 *   observeBatch?: (batch: object) => void, proposal?: (value: object) => void, playtest?: (notes: object|null) => void,
 *   performance?: (directions: unknown,effects?:unknown) => void}} [options]
 */
export function gameMaster(module, model, send, {images, playerName, effort = "low", fast = false, localAssistant = false, observeBatch = () => {}, proposal: record, playtest, performance} = {}) {
  if (typeof module !== "string" || !module.trim() || module.length > 12000) throw Error("Invalid module size");
  // Only the instructions and complete story are shared across plays.
  const effects = performance?.effects;
  const narration = performance?.narration;
  const live = performance && performance.live!==false;
  const voices = live ? performance.voices : undefined;
  const prefix = [
    {role: "developer", content: (images ? illustratedInstructions : instructions) + (playtest ? playtestInstructions : "") +
      (live ? voiceInstructions : "") + (narration ? narrationInstructions(live) : "") + (effects ? effectInstructions : "")},
    {role: "user", content: [
      {type: "input_text", text: JSON.stringify({module,images,voices,narration,effects}), prompt_cache_breakpoint: {mode: "explicit"}},
    ]},
  ];
  const cacheKey = "thinking-" + createHash("sha256").update(JSON.stringify(prefix)).digest("hex").slice(0, 32);
  /** @param {{phase: "start"|"move", opening?: string, memory: string, scene: object | null, recent: object[], text?: string, puzzlesSolved?: string[]}} move */
  return async ({ phase, opening, memory, scene = null, recent, text, puzzlesSolved = [] }) => {
    const starting = phase === "start";
    const progress = images ? {puzzlesSolved} : {};
    const frame = {phase, playerName, notebook: memory, scene, ...progress, recent,cast:performance?.cast,ambience:performance?.ambience,
      ...(!starting && {opening, command: text})};
    const input = [...prefix, {role: "user", content: JSON.stringify(frame)}];
    let draft = memory;
    const calls = new Set();
    for (let round = 0; round < 2;) {
      const allowTools = round === 0 && calls.size < toolLimit;
      const body = {
        model, store: false, service_tier: fast ? "fast" : "default",
        prompt_cache_key: cacheKey, prompt_cache_options: {mode: "explicit", ttl: "30m"},
        reasoning: { effort }, max_output_tokens: 1024,
        ...(allowTools && {tools:thinkingTools, parallel_tool_calls:false}),
        text: { format: { type: "json_object" } }, input,
      };
      const response = await send(JSON.stringify(body), AbortSignal.timeout(requestTimeout(localAssistant)));
      if (!response.ok) throw new TurnError("gateway");
      const data = await response.json();
      const { parts } = readResponses(data);
      if (parts.length !== 1) throw new TurnError("invalid_reply");
      const call = parts[0].functionCall;
      if (call) {
        if (!allowTools || calls.has(call.id) || !thinkingTools.some(t => t.name === call.name))
          throw new TurnError("invalid_reply");
        calls.add(call.id);
        const result = runTool(call,draft);
        if (call.name === "preview_edits") {
          const edits = call.args.edits;
          record?.({preview:true,edits,error:result.error,index:result.index});
          if (result.error) observeBatch({preview:true,error:result.error,index:result.index});
          else observeBatch({preview:true,operations:edits.map(e=>Object.keys(e).find(k=>k!=="replace")),
            patterns:edits.filter(e=>e.pattern)});
        }
        if ("notebook" in result) draft = result.notebook;
        input.push({type:"function_call",call_id:call.id,name:call.name,arguments:JSON.stringify(call.args)},
          {type:"function_call_output",call_id:call.id,output:JSON.stringify(result)});
        continue;
      }
      if (!parts[0].text) throw new TurnError("invalid_reply");
      let proposal;
      try { proposal = JSON.parse(parts[0].text); }
      catch { throw new TurnError("invalid_reply"); }
      // Strip private observations before validation, including any repair prompt.
      const notes = playtest ? readPlaytest(proposal?.playtest) : null;
      const directions = proposal?.performance;
      const selection = proposal?.effects;
      if (effects && proposal && typeof proposal === "object") delete proposal.effects;
      if ((live || narration) && proposal && typeof proposal === "object") delete proposal.performance;
      if (playtest && proposal && typeof proposal === "object") delete proposal.playtest;
      const {answer,correction} = judge(proposal,{starting,memory,draft,images,record});
      if (answer) {
        const {edits} = proposal;
        performance?.(directions,selection);
        playtest?.(notes);
        observeBatch({operations: edits.map(e => Object.keys(e).find(k => k !== "replace")),
          patterns: edits.filter(e => e.pattern)});
        return answer;
      }
      observeBatch({ correction });
      if (round++) throw new TurnError("invalid_reply");
      // Keep the original frame untouched. The rejected proposal is data,
      // never part of play history or a second game action.
      input.push({role:"user", content:JSON.stringify({correction, rejected:proposal})});
    }
    throw new TurnError("invalid_reply");
  };
}
