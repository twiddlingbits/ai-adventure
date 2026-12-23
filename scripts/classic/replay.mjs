// Disposable author checks. Nothing here loads credentials or creates a provider transport.
import { isDeepStrictEqual } from "node:util";
import { callable, operation, requestCharacterLimit } from "../../game-server/classic/ai/callable.ts";
import { defaultModel } from "../../game-server/providers/openai.ts";
import { advance, fresh, restart, rewind, save } from "../../game-server/classic/playthrough.ts";
import { validateProposal } from "../../engine/classic/gm/contract.ts";
import { finished, play, scene } from "../../engine/classic/index.ts";

export { requestCharacterLimit };

function measuredRequests(report) {
  return (report.sizes ?? []).map((characters, index) => ({
    number: index + 1, characters, sent: index < report.requests.length,
  }));
}

function blockedRequest(report) {
  return measuredRequests(report).find(({ characters, sent }) => !sent && characters > requestCharacterLimit);
}

function fields(value, allowed, path) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error(path + " must be an object");
  for (const key of Object.keys(value))
    if (!allowed.includes(key)) throw Error(path + ": unknown field " + key);
}

function providerReply(reply, number, json, openai) {
  const where = "reply " + number;
  fields(reply, ["call", "text", "narration"], where);
  if (Object.keys(reply).length !== 1 || json !== ("narration" in reply))
    throw Error(where + (json ? " needs structured narration" : " needs one call or text"));
  if (json) {
    fields(reply.narration, ["outcome", "line"], where + ".narration");
    if (typeof reply.narration.line !== "string" || typeof reply.narration.outcome !== "string")
      throw Error(where + " needs narration.outcome and narration.line");
  } else if ("call" in reply) {
    fields(reply.call, ["name", "arguments"], where + ".call");
    const args = reply.call.arguments;
    if (typeof reply.call.name !== "string" || !args || typeof args !== "object" || Array.isArray(args))
      throw Error(where + " needs call.name and call.arguments");
  } else if (typeof reply.text !== "string" || !reply.text.trim()) throw Error(where + " needs text");
  const text = json ? JSON.stringify(reply.narration) : reply.text;
  const call = reply.call;
  const id = "call_" + number;
  if (openai) {
    const part = call
      ? { type: "function_call", call_id: id, name: call.name, arguments: JSON.stringify(call.arguments) }
      : { type: "message", role: "assistant", content: [{ type: "output_text", text }] };
    return Response.json({ status: "completed", model: "recorded", output: [part] });
  }
  const part = call ? { functionCall: { id, name: call.name, args: call.arguments } } : { text };
  return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }] });
}

/**
 * @param {object[]} replies
 * @param {{history?: object[], provider?: string, report?: object, playerName?: string}} [options]
 */
export function recordedMaster(replies, {
  history = [], provider = "openai", report = {}, playerName,
} = {}) {
  if (!Array.isArray(replies) || replies.length > 6) throw Error("Expected up to six replies per turn");
  if (!["openai", "gemini"].includes(provider)) throw Error("Unknown case provider");
  const openai = provider === "openai";
  Object.assign(report, { requests: [], sizes: [], results: [], diagnostics: [], actions: [] });
  const gm = callable({
    model: openai ? defaultModel : undefined, history, reserve: async () => {},
    onRequestSize: size => report.sizes.push(size),
    trace: action => report.actions.push(action),
    diagnose: detail => report.diagnostics.push(detail),
    onFallback: () => { report.fallback = true; },
    direct: async body => {
      const request = JSON.parse(body);
      // The adapter can withdraw tools after a read uses the last action slot.
      const output = openai ? request.input.at(-1) : request.contents.at(-1).parts[0];
      if (output.type === "function_call_output") report.stop = JSON.parse(output.output).stop;
      if (output.functionResponse) report.stop = output.functionResponse.response.stop;
      const number = report.requests.push(request);
      if (report.sizes.length < number) report.sizes.push(body.length); // Shortcut narration.
      const reply = replies[number - 1];
      if (reply === undefined) {
        report.pending = request;
        throw Error("Missing recorded reply");
      }
      const json = openai ? !!request.text : request.generationConfig.responseMimeType === "application/json";
      try {
        return providerReply(reply, number, json, openai);
      } catch (error) {
        report.invalid = error.message;
        throw error;
      }
    },
  });
  const named = input => playerName ? { ...input, briefing: { ...input.briefing, playerName } } : input;
  return {
    // Only replay public exchanges. A writeHint request would put private
    // solution outlines in the trace and in the next unanswered request.
    presentation: gm.presentation,
    onFallback: gm.onFallback,
    narrate: input => gm.narrate(named(input)),
    converse: (input, perform) => gm.converse(named(input), operation => {
      const evidence = perform(operation);
      report.results.push(evidence);
      return evidence;
    }),
  };
}

const stopReasons = ["blocked", "interrupted", "limit", "finished", "loss", "control"];

async function mechanicsTurn(story, state, steps, text, expect, report) {
  if (!Array.isArray(steps) || !steps.length) throw Error("Expected a nonempty steps array");
  if (Object.hasOwn(expect, "stop") && !stopReasons.includes(expect.stop))
    throw Error("expect.stop must be an exact stop reason");

  // Validate the whole entry, even if an expected stop means some steps won't run.
  // Actual offering, reach and player evidence are checked at each ruling.
  const proposals = steps.map((step, index) => {
    const where = "Mechanics step " + (index + 1);
    fields(step, ["verb", "targetId", "parameters", "dropMethod", "destination", "description"], where);
    try {
      return validateProposal(story, operation({ name: "attempt_action", args: step }));
    } catch (error) {
      throw Error(where + ": " + error.message, { cause: error });
    }
  });

  let failure;
  const result = await play(story, state, text, {
    converse: async (_, perform) => {
      for (const proposal of proposals) {
        let evidence;
        try {
          evidence = perform(proposal);
        } catch (error) {
          failure = Error("Mechanics step " + (report.results.length + 1) + ": " + error.message, { cause: error });
          throw failure;
        }
        report.actions.push(proposal.verb);
        report.results.push(evidence);
        if (evidence.stop) break;
      }
      return "";
    },
  });
  // The production loop keeps earlier effects when a later call throws.
  if (failure) throw failure;
  // A local shortcut can return a result without invoking this Game Master.
  const executed = report.results.length;
  if (!executed) throw Error("Player text matched a shortcut or control. Omit it or supply the full wording for the steps.");
  const stop = report.results.at(-1).stop;
  if (executed < steps.length && (!stop || stop !== expect.stop))
    throw Error("Unused mechanics step " + (executed + 1) + " after stop " + stop + ". Check steps or set expect.stop.");
  return result;
}

function compare(expected, actual, path) {
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    if (!actual || typeof actual !== "object" || Array.isArray(actual)) throw Error(path + ": expected an object");
    for (const [key, child] of Object.entries(expected)) {
      if (!Object.hasOwn(actual, key)) throw Error(path + "." + key + " missing");
      compare(child, actual[key], path + "." + key);
    }
  } else if (!isDeepStrictEqual(expected, actual)) {
    throw Error(path + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
}

function offered(request) {
  const tools = request?.tools ?? [];
  const declarations = tools[0]?.functionDeclarations ?? tools;
  const parameters = declarations.find(tool => tool.name === "attempt_action")?.parameters;
  return parameters?.properties.targetId?.enum ?? [];
}

function verify(expect, run, result, report) {
  fields(expect, ["outcome", "stop", "state", "actions", "visible", "absent", "offered", "hidden", "diagnostic"], "expect");
  const { visible, absent, offered: shown, hidden, diagnostic, ...checks } = expect;
  const failure = report.diagnostics.find(d => d.stage !== "ruling");
  const problem = blockedRequest(report) ? "request_size"
    : failure?.reason ?? (report.fallback ? "fallback" : undefined);
  if (problem || diagnostic !== undefined) {
    if (!diagnostic || !expect.state || !Object.keys(expect.state).length) {
      if (problem === "fallback" && report.missingQuote)
        throw Error("Unexpected fallback. Include this verbatim discovery in the recorded reply: " + JSON.stringify(report.missingQuote));
      throw Error("Unexpected " + problem);
    }
    compare(diagnostic, problem, "diagnostic");
  }
  compare(checks, {
    state: run.state, actions: report.actions, outcome: result.event?.outcome ?? "control",
    stop: report.stop ?? report.results.at(-1)?.stop ?? null,
  }, "expect");
  const targets = offered(report.requests[0]);
  for (const [label, list, value, wanted] of [
    ["visible", visible, result.reply, true], ["absent", absent, result.reply, false],
    ["offered", shown, targets, true], ["hidden", hidden, targets, false],
  ]) {
    if (list === undefined) continue;
    if (!Array.isArray(list) || !list.length || list.some(s => typeof s !== "string" || !s))
      throw Error(label + " requires a nonempty string list");
    if (value === targets && !report.requests.length) throw Error("No model request to check for offered IDs");
    for (const needle of list) if (value.includes(needle) !== wanted)
      throw Error("Expected " + label + " " + JSON.stringify(needle));
  }
}

export function recent(run) {
  return run.history.slice(-3).map(({ input, reply, event }) => ({
    input, reply, ...(event?.drops && { drops: event.drops }),
  }));
}

/**
 * @param {import("../../engine/classic/index.ts").Adventure} story
 * @param {{turns: object[], [key:string]: unknown}} file
 * @param {{before?: (run:object, text:string|undefined, step:number)=>void,
 *   after?: (turn:object)=>void,
 *   onRequests?: (step:number, calls:{number:number, characters:number, sent:boolean}[])=>void,
 *   rehearse?:boolean}} [options]
 */
export async function replay(story, file, { before, after, onRequests, rehearse = false } = {}) {
  fields(file, ["version", "revision", "provider", "turns", "seed"], "case");
  if (file.provider !== undefined && !["openai", "gemini"].includes(file.provider)) throw Error("Unknown case provider");
  if (file.version !== 1 || !Array.isArray(file.turns) || file.turns.length > 200)
    throw Error("Expected case version 1 and an array of up to 200 turns");
  if (!Number.isSafeInteger(file.revision ?? 0) || (file.revision ?? 0) < 0) throw Error("Invalid case revision");
  const { seed = 0 } = file;
  if (!Number.isSafeInteger(seed) || seed < 0) throw Error("Invalid case seed");
  let run = fresh(story, "Tester", seed);
  for (const [index, turn] of file.turns.entries()) {
    const step = index + 1;
    const report = {};
    before?.(run, turn?.text, step);
    try {
      fields(turn, ["text", "replies", "steps", "expect", "control", "slot"], "turn");
      const mechanics = Object.hasOwn(turn, "steps");
      const { text, control, slot, replies = [], expect = {} } = turn;
      if (mechanics && ["replies", "control", "slot"].some(key => Object.hasOwn(turn, key)))
        throw Error("Supply steps on their own turn without replies or recovery controls");
      if (control !== undefined && !["undo", "restart", "save", "restore", "restoreStart"].includes(control))
        throw Error("Unknown control");
      if (!(mechanics && text === undefined) &&
          (control ? text !== undefined : typeof text !== "string" || !text.trim() || text.length > 1000))
        throw Error("Supply player text or one recovery control");
      if ((control === "save" || control === "restore" || slot !== undefined) &&
          (!["save", "restore"].includes(control) || typeof slot !== "string" || !slot.trim()))
        throw Error("Use a named slot for save or restore");
      const command = { action: control ?? "submit", text: mechanics ? text ?? "" : text, saveName: slot, revision: run.revision,
        runId: run.runId, requestId: "test-" + step };
      if (mechanics) {
        fields(expect, ["outcome", "stop", "state", "actions", "visible", "absent"], "expect");
        if (finished(run.state)) throw Error("Game ended before this turn");
        Object.assign(report, { mechanics: true, requests: [], results: [], diagnostics: [], actions: [] });
        const result = await mechanicsTurn(story, run.state, turn.steps, command.text, expect, report);
        run = advance(story, run, command, result);
        verify(expect, run, result, report);
        after?.({ step, turn, result, report, run });
        continue;
      }
      const gm = recordedMaster(replies, { history: recent(run), playerName: run.playerName, provider: file.provider, report });
      let result;
      if (control) {
        const next = control === "restart" ? restart(story, run, command, seed)
          : control === "save" ? save(story, run, command) : rewind(story, run, command);
        if (!next) throw Error("No point available for " + control);
        run = next;
        result = { reply: scene(story, run.state).description };
      } else {
        if (finished(run.state)) throw Error("Game ended before this turn");
        let failure;
        try { result = await play(story, run.state, text, gm); } catch (error) { failure = error; }
        // The production loop can recover from a bad response after a successful action.
        // Never let that fallback make a broken or unfinished recording pass.
        if (report.invalid) throw Error(report.invalid);
        if (report.pending) {
          if (rehearse) return { pending: report.pending, step, number: report.requests.length };
          throw Error("Missing reply " + report.requests.length);
        }
        if (failure) {
          const rejected = report.diagnostics.find(d => d.stage === "arguments" && d.recovery === "rejected");
          const reason = blockedRequest(report) ? "request_size" : rejected?.reason;
          if (!reason || reason !== expect?.diagnostic || report.results.some(e => e.result)) throw failure;
          // Rejection returns no turn and leaves history, revision and undo untouched.
          result = { reply: "" };
        } else run = advance(story, run, command, result);
      }
      if (replies.length > report.requests.length) throw Error("Unused reply " + (report.requests.length + 1));
      if (report.fallback) {
        const line = replies.at(-1)?.text ?? replies.at(-1)?.narration?.line;
        if (typeof line === "string")
          report.missingQuote = report.results.map(r => r.result?.literal).find(q => q && !line.includes(q));
      }
      verify(expect, run, result, report);
      after?.({ step, turn, result, report, run });
    } catch (error) {
      if (rehearse) throw Error("Rehearsal stopped at step " + step + ". Run the author check separately.");
      const blocked = blockedRequest(report);
      if (blocked) throw Error(
        "Walkthrough step " + step + " failed. Request " + blocked.number + " needs " + blocked.characters +
        " characters (limit " + requestCharacterLimit + ") and was not dispatched. " + error.message, { cause: error },
      );
      const request = report.requests?.at(-1);
      const detail = report.diagnostics?.find(d => d.stage !== "ruling");
      const context = request ? " Request " + report.requests.length + ". Offered targets: " +
        (offered(request).join(", ") || "none") + (detail ? ". " + detail.reason : "") : "";
      throw Error("Walkthrough step " + step + " failed. " + error.message + context, { cause: error });
    } finally {
      onRequests?.(step, measuredRequests(report));
    }
  }
  before?.(run, undefined, file.turns.length + 1);
  return { run };
}
