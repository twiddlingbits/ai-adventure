const endpoint = "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128";
const maxBytes = 1024 * 1024;

// At 128 kbps, even 30 seconds is under half a MiB. Bound the actual bytes
// received as well as the optional declared size. Never return a partial clip.
async function readEffect(response) {
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const length = response.headers.has("content-encoding") ? null : response.headers.get("content-length");
  if (response.status !== 200 || response.redirected || !response.body ||
      !["audio/mpeg", "audio/mp3"].includes(type) || Number(length) > maxBytes) throw Error();
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxBytes) throw Error();
    chunks.push(chunk);
  }
  if (size < 4 || (length !== null && size !== Number(length))) throw Error();
  const bytes = Buffer.concat(chunks);
  const tag = bytes.toString("latin1", 0, 3) === "ID3";
  const frame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  if (!tag && !frame) throw Error();
  return bytes;
}

/**
 * One allowance for a batch of original, non-musical effects prepared by the author.
 * @param {{apiKey:string,fetch?:typeof globalThis.fetch,timeoutMs?:number,callLimit?:number,secondsLimit?:number}} options
 */
export function createEffects({ apiKey, fetch = globalThis.fetch, timeoutMs = 45_000,
    callLimit = 10, secondsLimit = 60 }) {
  if (typeof apiKey !== "string" || !/^[!-~]+$/.test(apiKey)) throw Error("Supply a private ElevenLabs API key.");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000 ||
      !Number.isSafeInteger(callLimit) || callLimit < 0 || !Number.isFinite(secondsLimit) || secondsLimit < 0)
    throw Error("Invalid sound effect limits.");

  /**
   * @param {{text:string,duration:number,loop?:boolean,confirm:boolean}} input
   * @returns {Promise<Buffer>}
   */
  async function generate({ text, duration, loop = false, confirm }) {
    if (confirm !== true) throw Error("Confirm sound effect generation before spending ElevenLabs credits.");
    if (typeof text !== "string" || !text.isWellFormed() || !text.trim() ||
        Array.from(text.trim()).length > 450 || /[\p{Cc}\p{Bidi_Control}]/u.test(text.trim()))
      throw Error("Describe one non-musical sound effect in 1 to 450 characters on one line.");
    if (!Number.isFinite(duration) || duration < 0.5 || duration > 30 || typeof loop !== "boolean")
      throw Error("Use a duration of 0.5 to 30 seconds and a boolean loop setting.");

    // Reserve before awaiting any network work. Even a failed or timed-out
    // request may have been charged. Keep the reservation and never retry.
    if (callLimit === 0 || duration > secondsLimit + 1e-9) throw Error("The sound effect batch limit was reached.");
    callLimit--;
    secondsLimit -= duration;
    const controller = new AbortController();
    let status, timer;
    async function receive() {
      const response = await fetch(endpoint, {
        method: "POST", signal: controller.signal, redirect: "error",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({
          model_id: "eleven_text_to_sound_v3", text: text.trim(), duration_seconds: duration, loop,
        }),
      });
      status = response.status;
      return readEffect(response);
    }
    try {
      const deadline = new Promise((_, reject) => { timer = setTimeout(reject, timeoutMs); });
      return await Promise.race([receive(), deadline]);
    } catch {
      controller.abort();
      if (status === 401 || status === 403)
        throw Error("ElevenLabs denied access. Check the API key and its Sound Effects permission.");
      if (status === 429) throw Error("ElevenLabs reached a rate or credit limit. Check usage before retrying.");
      throw Error("ElevenLabs sound effect generation failed. Check usage before retrying.");
    } finally {
      clearTimeout(timer);
    }
  }

  return { generate };
}
