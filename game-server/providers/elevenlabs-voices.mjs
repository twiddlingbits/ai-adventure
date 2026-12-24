import { randomInt } from "node:crypto";

// Voice management belongs to an author's explicit commands. The player and
// the GM only need the separate speech provider and the resulting cast.
export const defaultDesignModel = "eleven_ttv_v4";
const models = [defaultDesignModel, "eleven_ttv_v3", "eleven_multilingual_ttv_v2"];
const MiB = 1024 * 1024;
const unsafe = /[\p{Cc}\p{Bidi_Control}]/u;
const identifier = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
const token = value => typeof value === "string" && /^[!-~]{1,512}$/.test(value);
const invalid = () => Error("ElevenLabs returned an unusable voice response.");

function field(value, minimum, maximum, message) {
  if (typeof value !== "string" || !value.isWellFormed()) throw Error(message);
  const text = value.trim();
  const length = Array.from(text).length;
  if (length < minimum || length > maximum || unsafe.test(text.replace(/[\t\r\n]/g, ""))) throw Error(message);
  return text;
}

function nameOf(value) {
  const name = field(value, 1, 100, "Use a voice name of 1 to 100 characters.");
  if (unsafe.test(name)) throw Error("Use one line for the voice name.");
  return name;
}

const describe = value => field(value, 20, 1000, "Describe the voice in 20 to 1,000 characters.");
function confirmRequest(confirm) {
  if (confirm !== true) throw Error("Confirm this voice operation before sending it to ElevenLabs.");
}

// Library names and descriptions are user-submitted. Return only bounded
// single-line display text, without terminal control codes or bidi overrides.
function display(value, limit) {
  if (typeof value !== "string") return "";
  const text = value.toWellFormed().replace(/[\p{Cc}\p{Bidi_Control}\s]+/gu, " ").trim();
  return Array.from(text).slice(0, limit).join("");
}

async function readJSON(response, limit) {
  if (!response.body || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      Number(response.headers.get("content-length")) > limit) throw invalid();
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > limit) throw invalid();
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}

function preview(part) {
  const { generated_voice_id: id, audio_base_64: data, media_type: type } = part ?? {};
  if (!identifier(id) || (type && !["audio/mpeg","audio/mp3","mp3"].includes(type)) ||
      typeof data !== "string" || !data || data.length > 6 * MiB) throw invalid();
  const audio = Buffer.from(data, "base64");
  if (audio.length > 4 * MiB || audio.toString("base64") !== data) throw invalid();
  return { id, audio };
}

function saved(result) {
  if (!identifier(result?.voice_id)) throw invalid();
  return { id: result.voice_id };
}

/** @param {{apiKey:string,fetch?:typeof globalThis.fetch,timeoutMs?:number,callLimit?:number}} options */
export function createVoiceLibrary({ apiKey, fetch = globalThis.fetch, timeoutMs = 45_000, callLimit = 25 }) {
  if (typeof apiKey !== "string" || !/^[!-~]+$/.test(apiKey)) throw Error("Supply a private ElevenLabs API key.");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000 ||
      !Number.isSafeInteger(callLimit) || callLimit < 0) throw Error("Invalid voice operation limits.");

  // One attempt per operation, including timeouts and denials. A timed-out
  // design may have spent credits and an add or save may have used a slot.
  async function request(path, permission, body, limit = 2 * MiB) {
    if (!callLimit) throw Error("The voice request limit was reached.");
    callLimit--;
    const controller = new AbortController();
    const headers = { "xi-api-key": apiKey, Accept: "application/json" };
    const options = { method: "GET", headers, redirect: "error", signal: controller.signal };
    if (body) {
      options.method = "POST";
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    let status, timer;
    async function receive() {
      const response = await fetch("https://api.elevenlabs.io" + path, options);
      status = response.status;
      if (!response.ok || response.redirected) throw invalid();
      return readJSON(response, limit);
    }
    try {
      const deadline = new Promise((_, reject) => { timer = setTimeout(reject, timeoutMs); });
      return await Promise.race([receive(), deadline]);
    } catch {
      controller.abort();
      if (status === 401 || status === 403)
        throw Error("ElevenLabs denied access. Check the API key and its " + permission + " permission.");
      if (status === 429) throw Error("ElevenLabs reached a rate or credit limit. Check usage before retrying.");
      throw Error("ElevenLabs voice request failed. Check the workspace and usage before retrying.");
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * @param {{query?:string,shared?:boolean,page?:string}} [options]
   * @returns {Promise<{voices:{id:string,name:string,description:string,owner?:string}[],nextPage?:string}>}
   */
  async function search({ query = "", shared = false, page } = {}) {
    if (typeof shared !== "boolean") throw Error("Choose workspace or shared voices.");
    const term = field(query, 0, 200, "Use up to 200 characters for the voice search.");
    const params = new URLSearchParams({ page_size: "20" });
    if (term) params.set("search", term);
    if (shared) {
      if (page !== undefined && (!(typeof page === "string" || Number.isInteger(page)) ||
          !/^(0|[1-9]\d{0,8})$/.test(page))) throw Error("Use a nonnegative shared voice page number.");
      params.set("page", String(page ?? 0));
    } else {
      if (page !== undefined && !token(page)) throw Error("Use the workspace page token from a previous search.");
      if (page !== undefined) params.set("next_page_token", page);
      params.set("include_total_count", "false");
    }
    const path = shared ? "/v1/shared-voices" : "/v2/voices";
    const result = await request(path + "?" + params, "Voices Read");
    // The first workspace page may include additional default voices.
    if (!Array.isArray(result?.voices) || result.voices.length > 100) throw invalid();
    const voices = [];
    for (const entry of result.voices) {
      const { voice_id: id, public_owner_id: owner } = entry ?? {};
      const name = display(entry?.name, 100);
      if (!identifier(id) || !name || (shared && !identifier(owner))) continue;
      voices.push({ id, name, description: display(entry.description, 1000), ...(shared && { owner }) });
    }
    if (result.has_more !== true) return { voices };
    const nextPage = shared ? String(Number(page ?? 0) + 1) : result.next_page_token;
    if (!token(nextPage)) throw invalid();
    return { voices, nextPage };
  }

  /** @param {{id:string,owner:string,name:string,confirm:true}} options */
  async function add({ id, owner, name, confirm }) {
    confirmRequest(confirm);
    if (!identifier(id) || !identifier(owner)) throw Error("Use the voice ID and owner from a shared voice search.");
    return saved(await request(`/v1/voices/add/${owner}/${id}`, "Voices Write", { new_name: nameOf(name) }));
  }

  /**
   * @param {{description:string,text:string,seed?:number,model?:string,confirm:true}} options
   * @returns {Promise<{model:string,seed:number,previews:{id:string,audio:Buffer}[]}>}
   */
  async function design({ description, text, seed = randomInt(0x80000000), model = defaultDesignModel, confirm }) {
    confirmRequest(confirm);
    if (!models.includes(model)) throw Error("Choose a supported ElevenLabs voice design model.");
    if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw Error("Use an integer seed from 0 to 2147483647.");
    const result = await request("/v1/text-to-voice/design?output_format=mp3_44100_128", "Voice Generation", {
      model_id: model, voice_description: describe(description), seed,
      text: field(text, 100, 1000, "Use 100 to 1,000 characters of audition text."),
    }, 16 * MiB);
    if (!Array.isArray(result?.previews) || result.previews.length !== 3) throw invalid();
    const previews = result.previews.map(preview);
    if (new Set(previews.map(p => p.id)).size !== 3) throw invalid();
    return { model, seed, previews };
  }

  /** @param {{id:string,name:string,description:string,confirm:true}} options */
  async function save({ id, name, description, confirm }) {
    confirmRequest(confirm);
    if (!identifier(id)) throw Error("Choose one generated preview ID.");
    return saved(await request("/v1/text-to-voice", "Voice Generation", {
      generated_voice_id: id, voice_name: nameOf(name), voice_description: describe(description),
    }));
  }

  return { search, add, design, save };
}
