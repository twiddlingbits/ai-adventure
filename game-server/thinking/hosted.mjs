import { randomUUID } from "node:crypto";
import { pictureResponse } from "./picture-response.mjs";
import { openAITransport } from "../providers/openai.ts";
import { gameMaster } from "./game-master.mjs";
import { turnLease } from "./tools.mjs";
import { playtestImages, playtestState } from "./playtest.mjs";
import { choices } from "./model-choices.mjs";
import { savedPerformance, speechResponse, playtestVoices } from "./voice.mjs";
import { savedEffects,effectNotes } from "./effects.mjs";
import { browserActions, digest, fingerprint, uuid, valid } from "./session-actions.mjs";

const cookie = "__Host-thinking";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const json = (data, status = 200, extra) => Response.json(data, { status, headers: { ...headers, ...extra } });
const key = token => "thinking-" + digest(token);
const unchanged = (value, result) => ({ value, result });

async function payload(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      !request.body) return;
  let size = 0;
  const chunks = [];
  for await (const chunk of request.body) {
    size += chunk.length;
    if (size > 8192) return;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(Buffer.concat(chunks)));
  } catch {
    return;
  }
}

class BudgetDenied extends Error {}

function hostedModels(apiKey, baseUrl, reserve, onPlaytest) {
  return {
    name: "astra",
    onPlaytest, onListen:onPlaytest,
    models: choices.map(({id,label}) => ({id,label})),
    respond(story, audit, id, fast, playerName, performance) {
      const {model,effort} = choices.find(c => c.id === id);
      const transport = openAITransport(apiKey, baseUrl);
      const send = async (body, signal) => {
        // Reserve every model request, including tool continuations and repair.
        if (await reserve() !== true) throw new BudgetDenied();
        return transport(body, signal);
      };
      return gameMaster(story.module, model, send, {effort, fast, playerName, performance,images:story.art?.images,
        playtest:onPlaytest ? notes => { audit.notes = notes; } : undefined});
    },
  };
}

// The function entry point verifies the public host and request origin. Guest
// identity comes only from a random server-issued cookie in this engine's scope.
/**
 * @typedef {{session:string,revision:string,story?:string,storyHash?:string,model?:string}} PlaytestContext
 * @typedef {(event:{phase:string,turn:number}, context:PlaytestContext) => void} PlaytestObserver
 * @param {{stories: object[], store: import("../storage/index.ts").Store<any>,
 *  speech?:import("./voice.mjs").Speech,
 *  onPlaytest?:PlaytestObserver,
 *  newGuest?: () => Promise<boolean>, reserve: () => Promise<boolean>, apiKey: string, baseUrl?: string}} options
 * @returns {(request: Request) => Promise<Response>}
 */
export function createThinkingHandler({stories, store, newGuest = async () => true, reserve, apiKey, baseUrl,speech,onPlaytest}) {
  return thinkingHandler({ stories, store, newGuest, provider: {...hostedModels(apiKey, baseUrl, reserve, onPlaytest),speech} });
}

// Both the embedded game and the website use the same receipts and save protocol.
export function thinkingHandler({stories, store, newGuest = async () => true, provider, leaseMs = turnLease(false)}) {
  const actions = browserActions(stories, provider);
  const view = row => actions.view(row.revision, row.game);

  async function open(token) {
    let row = token && await store.update(key(token), value => unchanged(value, value));
    if (!row) {
      if (!await newGuest()) return json({error:"busy"}, 429);
      token = randomUUID();
      row = {revision:randomUUID(), game:null, receipts:[]};
      await store.update(key(token), () => ({value:row}));
    }
    return json(view(row), 200, {
      "Set-Cookie": cookie+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000",
    });
  }

  async function picture(token, query, requestHeaders) {
    const id = query.get("story"), file = query.get("file");
    if (token && query.size === 2 && id && file) {
      const bytes = await store.update(key(token), value =>
        unchanged(value, actions.picture(value?.game, id, file)));
      if (bytes) return pictureResponse(bytes,file,requestHeaders);
    }
    return json({error:"invalid"}, 404);
  }

  async function act(owner, p) {
    const hash = fingerprint(p);
    const claim = randomUUID();
    let accepted;
    function accept(row, command, state) {
      const {story,playerName} = command;
      const value = {
        revision: randomUUID(),
        game: {id:story.id, hash:story.hash, playerName, state,
          ...savedEffects(row.game,command,state),
          ...savedPerformance(row.game,command,state,!!provider.speech)},
        // Undo must not undo a receipt. Older retries still fail the revision check.
        receipts: [...row.receipts.slice(-127), {id:p.id, hash}],
      };
      if (provider.onPlaytest) accepted = {session:owner, story:story.id, storyHash:story.hash, model:command.model,
        objectiveChanged:command.starting ? null : command.state.scene.objective !== state.scene.objective,
        revision:value.revision, audio:{...playtestVoices(story,value.game,!!provider.speech),...effectNotes(value.game)}};
      return {value, result:view(value)};
    }

    // Observe only a newly committed action. A receipt replay also returns a
    // game view, but never calls accept. Undo restores a view without a GM call.
    async function observed(result, notes = null) {
      if (accepted && result.game) {
        try {
          const {game} = result;
          await provider.onPlaytest({phase:p.action, turn:game.history.length, outcome:game.outcome,
            state:playtestState(game,accepted.objectiveChanged),
            ...playtestImages(game), ...accepted.audio,playtest:notes}, accepted);
        } catch {
          console.warn("Could not record private playtest notes. Your move was saved.");
        }
      }
      return result;
    }

    const result = await store.update(owner, row => {
      const reject = error => unchanged(row, {error});
      if (!row) return reject("expired");
      const receipt = row.receipts.find(r => r.id === p.id);
      if (receipt) return receipt.hash === hash ? unchanged(row, view(row)) : reject("invalid");
      if (row.revision !== p.revision) return reject("stale");
      if (row.untilMs > Date.now()) return reject("busy");
      const command = actions.prepare(row.game,p);
      if (command.error) return reject(command.error);
      if (p.action === "undo") return accept(row, command, actions.play(p,command));
      if (command.state?.ids.includes(p.id)) return reject("invalid");
      // Keep ownership across tool continuations without holding a DB transaction.
      return {value:{...row, claim, untilMs:Date.now()+leaseMs}, result:{command}};
    });
    if (!result.command) return observed(result);

    const {command} = result;
    try {
      const audit = provider.onPlaytest ? {} : undefined;
      const state = await actions.play(p,command,audit);
      const saved = await store.update(owner, row => row?.claim === claim
        ? accept(row,command,state) : unchanged(row,{error:"stale"}));
      return observed(saved, audit?.notes);
    } catch (error) {
      // Never clear a replacement worker's claim. If a save succeeded but its
      // acknowledgement was lost, return the existing receipt instead.
      return store.update(owner, row => {
        if (row?.claim !== claim) return unchanged(row, row?.receipts.some(r => r.id === p.id && r.hash === hash)
          ? view(row) : {error:"stale"});
        const {claim:expired, untilMs, ...value} = row;
        return {value, result:{error:error instanceof BudgetDenied ? "budget" : "failed"}};
      });
    }
  }

  return async request => {
    try {
      const url = new URL(request.url);
      if (url.pathname !== "/api/thinking") return json({error:"invalid"}, 404);
      const raw = request.headers.get("cookie")?.split(/;\s*/).find(c => c.startsWith(cookie+"="));
      const value = raw?.slice(cookie.length+1);
      const token = uuid(value) ? value : null;
      if (request.method === "GET")
        return await (url.search ? picture(token, url.searchParams, request.headers) : open(token));
      if (request.method !== "POST") return json({error:"invalid"}, 405, {Allow:"GET, POST"});
      if (!token) return json({error:"expired"}, 409);
      const p = await payload(request);
      if (!url.search && p?.action==="speak" && (provider.speech || stories.some(s=>s.narration || s.effects))) {
        const owner = key(token);
        const row = await store.update(owner,value=>unchanged(value,value));
        return speechResponse(provider,stories,owner,row,p);
      }
      if (url.search || !valid(p,provider.models)) return json({error:"invalid"}, 400);
      const result = await act(key(token),p);
      return json(result, result.error ? 409 : 200);
    } catch {
      return json({error:"unknown"}, 503);
    }
  };
}
