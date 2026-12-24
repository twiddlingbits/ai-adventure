import { start } from "../../engine/thinking/session.mjs";

// Keep the opening's receipts separate from the first player command.
export async function rehearseOpening(key, story, provider, report = row => console.log(JSON.stringify(row))) {
  const audit = {key, phase:"start", hash:story.hash, receipts:[], batches:[], proposals:[]};
  const began = performance.now();
  try {
    const state = await start(provider.respond(story, audit), story.art?.images);
    Object.assign(audit, {reply:state.opening, scene:state.scene, memory:state.memory, outcome:state.outcome});
    return state;
  } catch (error) {
    audit.category = error.category ?? "failed";
    throw error;
  } finally {
    report({...audit, elapsedMs:Math.round(performance.now() - began)});
  }
}

// Only for a synthetic position partway through a rehearsal. Validate it with
// the session's ordinary checks, without inventing commands or spending a call.
export function stagePosition({scene, memory}, images) {
  return start(() => ({
    reply:scene.description, scene, memory, outcome:"playing",
    ...(images && {handout:null, newlySolved:[]}),
  }), images);
}
